import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { cookiePair, createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const closeSession = (sessionId: string) =>
  h.fx.database.writeTx((tx) =>
    h.services.core.tableSessions.closeSession(
      tx,
      { kind: "staff", id: "x", role: "Manager", displayName: "M" },
      sessionId,
    ),
  );

describe("U1 sessions over HTTP", () => {
  test("BR3.1 a Waiter opening a session gets 403 FORBIDDEN and nothing is created", async () => {
    const waiter = await h.login("waiter");
    const res = await h.call("POST", "/api/sessions", {
      cookie: waiter,
      body: { tableId: h.fx.tables[0]?.id },
    });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code: string }).code).toBe("FORBIDDEN");
    expect(h.fx.database.db.select().from(schema.tableSession).all()).toHaveLength(0);
  });

  test("BR3.2 opening session 1-A and then 1-B on the same table; both are listed with the QR link and open sessions", async () => {
    const manager = await h.login("manager");
    const a = await h.openSession(0, manager);
    const b = await h.openSession(0, manager);
    expect([a.label, b.label]).toEqual(["1-A", "1-B"]);
    expect(a.code.length).toBeGreaterThanOrEqual(22); // 16 bytes base64url
    const res = await h.call("POST", "/api/sessions", {
      cookie: manager,
      body: { tableId: h.fx.tables[1]?.id },
    });
    const body = (await res.json()) as { joinUrl: string; expiresAt: string; session: { label: string } };
    expect(body.joinUrl).toStartWith("http://localhost:3000/join/");
    expect(Date.parse(body.expiresAt) - h.fx.clock.now().getTime()).toBe(15 * 60 * 1000);
    expect(body.session.label).toBe("2-A");
    const tables = (await (await h.call("GET", "/api/tables", { cookie: manager })).json()) as {
      name: string;
      openSessions: { label: string }[];
    }[];
    expect(tables.find((t) => t.name === "1")?.openSessions.map((s) => s.label)).toEqual(["1-A", "1-B"]);
  });

  test("NFR6.2 joining sets the guest_device cookie as HttpOnly; Secure; SameSite=Lax and consumes the code once", async () => {
    const { sessionId, code } = await h.openSession();
    const info = await h.call("GET", `/api/join/${code}`);
    expect(info.status).toBe(200);
    expect(await info.json()).toMatchObject({
      codeState: "valid",
      label: "1-A",
      shopName: "Test Shop",
      alreadyInSession: false,
    });
    const res = await h.call("POST", `/api/join/${code}`, { body: {} });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sessionId, label: "1-A", deviceLabel: "Guest 1" });
    const raw = res.headers.getSetCookie().find((c) => c.startsWith("guest_device="));
    expect(raw).toBeDefined();
    for (const attr of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=86400"])
      expect(raw).toContain(attr);
    // A second device with the same code is refused.
    const second = await h.call("POST", `/api/join/${code}`, { body: {} });
    expect(second.status).toBe(409);
    expect(((await second.json()) as { code: string }).code).toBe("JOIN_CODE_USED");
  });

  test("R-10 resending the join with the same key re-issues the cookie for the same device and returns the old 200", async () => {
    const { sessionId, code } = await h.openSession();
    const key = crypto.randomUUID();
    const first = await h.join(code, { key });
    const again = await h.join(code, { key });
    expect(again.res.status).toBe(200);
    expect(await again.res.json()).toMatchObject({ sessionId });
    expect(again.cookie).toStartWith("guest_device=");
    expect(again.cookie).not.toBe(first.cookie); // a new token (only hashes are stored)
    expect(h.fx.database.db.select().from(schema.guestDevice).all()).toHaveLength(1); // same device
    // The new cookie works, the superseded one no longer does.
    expect((await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: again.cookie })).status).toBe(
      200,
    );
    expect((await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: first.cookie })).status).toBe(
      401,
    );
    // The idempotency record never holds the raw device token.
    const stored = JSON.stringify(h.fx.database.db.select().from(schema.idempotencyRecord).all());
    expect(stored).not.toContain(again.cookie.split("=")[1] ?? "?");
  });

  test("BR3.3 R-10 joining after the session closed returns SESSION_CLOSED, also for a resend of a stored success", async () => {
    const { sessionId, code } = await h.openSession();
    const key = crypto.randomUUID();
    const first = await h.join(code, { key });
    expect(first.res.status).toBe(200);
    closeSession(sessionId);
    const resend = await h.join(code, { key });
    expect(resend.res.status).toBe(409);
    expect(((await resend.res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    expect(resend.cookie).toBe(""); // no cookie on a closed session
    const fresh = await h.join(code);
    expect(fresh.res.status).toBe(409);
    expect(((await fresh.res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    // The old device cookie is rejected too (BR8.5).
    const afterClose = await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: first.cookie });
    expect(afterClose.status).toBe(409);
  });

  test("BR3.6 device 1-A calling a route of session 1-B gets 403, and its own session works", async () => {
    const manager = await h.login("manager");
    const a = await h.openSession(0, manager);
    const b = await h.openSession(0, manager);
    const deviceA = (await h.join(a.code)).cookie;
    expect((await h.call("GET", `/api/sessions/${a.sessionId}/cart`, { cookie: deviceA })).status).toBe(200);
    const other = await h.call("GET", `/api/sessions/${b.sessionId}/cart`, { cookie: deviceA });
    expect(other.status).toBe(403);
    const write = await h.call("POST", `/api/sessions/${b.sessionId}/cart/lines`, {
      cookie: deviceA,
      body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
    });
    expect(write.status).toBe(403);
    // Guests can read the menu, and join codes are NOT readable from a session's other device.
    expect((await h.call("GET", "/api/menu", { cookie: deviceA })).status).toBe(200);
    expect(cookiePair(other, "guest_device")).toBeUndefined();
  });
});
