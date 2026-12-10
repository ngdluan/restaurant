import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { cookiePair, createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const devices = () => h.fx.database.db.select().from(schema.guestDevice).all();

describe("U4 join over HTTP", () => {
  test("BR19.3 two devices racing for one code: exactly one wins, the loser gets 409 JOIN_CODE_USED, no cookie and no device", async () => {
    const { code } = await h.openSession();
    const results = await Promise.all([h.join(code), h.join(code)]);
    const statuses = results.map((r) => r.res.status).sort();
    expect(statuses).toEqual([200, 409]);
    const loser = results.find((r) => r.res.status === 409);
    const body = loser ? ((await loser.res.json()) as { code: string }) : { code: "" };
    expect(body.code).toBe("JOIN_CODE_USED");
    expect(loser?.cookie).toBe("");
    expect(devices()).toHaveLength(1);
  });

  test("BR19.3 the loser pressing again with the same key still gets the same 409 (stored with the key)", async () => {
    const { code } = await h.openSession();
    await h.join(code);
    const key = crypto.randomUUID();
    const first = await h.join(code, { key });
    const again = await h.join(code, { key });
    expect([first.res.status, again.res.status]).toEqual([409, 409]);
    expect(devices()).toHaveLength(1);
  });

  test("BR19.8 a replay with the winner's cookie is the stored answer: no new cookie, the token still works", async () => {
    const { code } = await h.openSession();
    const key = crypto.randomUUID();
    const winner = await h.join(code, { key });
    const replay = await h.join(code, { key, cookie: winner.cookie });
    expect(replay.res.status).toBe(200);
    expect(cookiePair(replay.res, "guest_device")).toBeUndefined();
    const menu = await h.call("GET", "/api/menu", { cookie: winner.cookie });
    expect(menu.status).toBe(200);
  });

  test("BR19.8 another device replaying the winner's key after the winner was active gets 409 and no token", async () => {
    const { code, sessionId } = await h.openSession();
    const key = crypto.randomUUID();
    const winner = await h.join(code, { key });
    // The winner makes a real call a little later: it is now "active" (lastSeenAt moved past joinedAt).
    h.fx.clock.advance(2000);
    await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: winner.cookie,
      body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
    });
    const thief = await h.join(code, { key });
    expect(thief.res.status).toBe(409);
    expect(thief.cookie).toBe("");
    expect((await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: winner.cookie })).status).toBe(
      200,
    );
  });

  test("BR19.8 a lost response (no cookie, never used, within 60 s) is answered once with a fresh cookie and a security log line", async () => {
    const { code } = await h.openSession();
    const key = crypto.randomUUID();
    const first = await h.join(code, { key });
    const retry = await h.join(code, { key });
    expect(retry.res.status).toBe(200);
    expect(retry.cookie).not.toBe("");
    expect(retry.cookie).not.toBe(first.cookie);
    expect(devices()).toHaveLength(1);
    expect(h.logs.some((l) => l.includes("join.token_reissued"))).toBe(true);
    expect(h.logs.join("\n")).not.toContain(retry.cookie.split("=")[1] ?? "x");
  });

  test("BR19.4 BR19.5 the member reopening its own used link is let in; GET never uses a code", async () => {
    const { code, sessionId } = await h.openSession();
    const first = await h.join(code);
    const info = (await (await h.call("GET", `/api/join/${code}`, { cookie: first.cookie })).json()) as {
      alreadyInSession: boolean;
      deviceLabel?: string;
    };
    expect(info).toMatchObject({ alreadyInSession: true, deviceLabel: "Guest 1" });
    const again = await h.join(code, { cookie: first.cookie });
    expect(again.res.status).toBe(200);
    expect(cookiePair(again.res, "guest_device")).toBeUndefined();
    expect(devices()).toHaveLength(1);
    // A second QR code: three GETs (a link preview) do not consume it.
    const made = (await (
      await h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: first.cookie })
    ).json()) as {
      joinUrl: string;
    };
    const next = made.joinUrl.split("/join/")[1] ?? "";
    for (let i = 0; i < 3; i++) expect((await h.call("GET", `/api/join/${next}`)).status).toBe(200);
    expect(devices()).toHaveLength(1);
    const used = h.fx.database.db
      .select()
      .from(schema.joinCode)
      .all()
      .filter((c) => c.usedAt);
    expect(used).toHaveLength(1);
    expect((await h.join(next)).res.status).toBe(200);
  });

  test("BR19.1 BR19.2 a guest makes an invite code; the older unused codes keep working", async () => {
    const { code: first, sessionId } = await h.openSession();
    const a = await h.join(first);
    const spare = (await (
      await h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: a.cookie })
    ).json()) as {
      joinUrl: string;
      expiresAt: string;
    };
    const newer = (await (
      await h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: a.cookie })
    ).json()) as {
      joinUrl: string;
    };
    expect(Date.parse(spare.expiresAt)).toBeGreaterThan(h.fx.clock.now().getTime());
    expect((await h.join(spare.joinUrl.split("/join/")[1] ?? "")).res.status).toBe(200);
    expect((await h.join(newer.joinUrl.split("/join/")[1] ?? "")).res.status).toBe(200);
    expect(devices()).toHaveLength(3);
  });
});

describe("U4 join link previews", () => {
  test("a HEAD /join/{code} answers like GET without a body and never consumes the code", async () => {
    const { code } = await h.openSession();
    const get = await h.call("GET", `/api/join/${code}`);
    const head = await h.call("HEAD", `/api/join/${code}`);
    expect(head.status).toBe(get.status);
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    expect(head.headers.get("cache-control")).toBe(get.headers.get("cache-control"));
    expect(devices()).toHaveLength(0);
    expect(((await get.json()) as { codeState: string }).codeState).toBe("valid");
    // Previews of an unknown code are the same status as GET too, and still no device or code is touched.
    const missingGet = await h.call("GET", "/api/join/unknown-code");
    const missingHead = await h.call("HEAD", "/api/join/unknown-code");
    expect(missingHead.status).toBe(missingGet.status);
    expect(await missingHead.text()).toBe("");
    // The code is still good for the first real guest, and then a preview shows it as used (status unchanged).
    expect((await h.join(code)).res.status).toBe(200);
    expect(devices()).toHaveLength(1);
    expect((await h.call("HEAD", `/api/join/${code}`)).status).toBe(200);
    expect(devices()).toHaveLength(1);
  });
});
