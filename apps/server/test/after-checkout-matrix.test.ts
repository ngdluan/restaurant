// NFR5.8, BR42.1, BR42.2: after checkout EVERY call of a device of the session is refused with 409 SESSION_CLOSED,
// one row per route (read and write), and no record is created. Fake data only.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { FakeProvider } from "../../../packages/core/test/fake-provider.ts";
import { confirmOver, decisionsFor, loginAll, mixedSession, previewOf, type Staff } from "./checkout-http.ts";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
let staff: Staff;
const provider = new FakeProvider("deepseek", { kind: "text", text: '{"reply":"hi","suggestions":[]}' });
beforeEach(async () => {
  provider.calls.length = 0;
  h = await createHarness({ providers: [provider] });
  staff = await loginAll(h);
});
afterEach(() => h.close());

const counts = () => {
  const db = h.fx.database.db;
  return {
    orders: db.select().from(schema.order).all().length,
    orderItems: db.select().from(schema.orderItem).all().length,
    cartLines: db.select().from(schema.cartLine).all().length,
    requests: db.select().from(schema.cancelRequest).all().length,
    codes: db.select().from(schema.joinCode).all().length,
    devices: db.select().from(schema.guestDevice).all().length,
    records: db.select().from(schema.checkoutRecord).all().length,
  };
};

describe("U6 after-checkout matrix (NFR5.8)", () => {
  test("every route a guest device can call answers 409 SESSION_CLOSED after checkout and creates nothing", async () => {
    const m = await mixedSession(h, staff);
    // State to attack with: a cart line, a pending cancel request, a spare QR code.
    const line = (await (
      await h.call("POST", `/api/sessions/${m.sessionId}/cart/lines`, {
        cookie: m.guest,
        body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
      })
    ).json()) as { lines: { cartLineId: string }[]; version: number };
    const lineId = line.lines[0]?.cartLineId ?? "";
    const request = (await (
      await h.call("POST", `/api/items/${m.tea.orderItemId}/cancel-requests`, {
        cookie: m.guest,
        body: { expectedStatus: "Cooking", version: m.tea.version },
      })
    ).json()) as { cancelRequestId: string };
    const spare = (await (
      await h.call("POST", `/api/sessions/${m.sessionId}/join-codes`, { cookie: m.guest })
    ).json()) as { joinUrl: string };
    const spareCode = spare.joinUrl.split("/join/")[1] ?? "";

    // The cart line stays in the cart, so clear it before the preview so the fingerprint is just the items.
    const p = await previewOf(h, m.sessionId, staff.manager);
    const done = await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      expectedTotal: 75000,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    expect(done.status).toBe(200);
    const before = counts();
    const sid = m.sessionId;
    const g = m.guest;
    const get = (path: string) => h.call("GET", path, { cookie: g });
    const post = (path: string, body: unknown = {}) => h.call("POST", path, { cookie: g, body });

    const matrix: [string, () => Promise<Response>][] = [
      [
        "POST cart line",
        () => post(`/api/sessions/${sid}/cart/lines`, { dishId: h.fx.dishes[1]?.id, quantity: 1 }),
      ],
      [
        "PATCH cart line",
        () =>
          h.call("PATCH", `/api/sessions/${sid}/cart/lines/${lineId}`, { cookie: g, body: { quantity: 3 } }),
      ],
      [
        "DELETE cart line",
        () => h.call("DELETE", `/api/sessions/${sid}/cart/lines/${lineId}`, { cookie: g }),
      ],
      ["POST order", () => post(`/api/sessions/${sid}/orders`, { cartVersion: line.version })],
      [
        "POST cancel New item",
        () => post(`/api/items/${m.rolls.orderItemId}/cancel`, { expectedStatus: "New", version: 1 }),
      ],
      [
        "POST cancel request",
        () =>
          post(`/api/items/${m.tea.orderItemId}/cancel-requests`, {
            expectedStatus: "Cooking",
            version: m.tea.version,
          }),
      ],
      ["POST withdraw request", () => post(`/api/cancel-requests/${request.cancelRequestId}/withdraw`)],
      ["POST invite QR", () => post(`/api/sessions/${sid}/join-codes`)],
      ["POST assistant", () => post(`/api/sessions/${sid}/assistant`, { question: "What is good?" })],
      ["GET cart", () => get(`/api/sessions/${sid}/cart`)],
      ["GET history", () => get(`/api/sessions/${sid}/history`)],
      ["GET menu", () => get("/api/menu")],
      ["GET most-ordered", () => get("/api/recommendations/most-ordered")],
      ["GET together", () => get(`/api/sessions/${sid}/recommendations/together`)],
      ["GET snapshot", () => get(`/api/realtime/snapshot?channels=session:${sid}`)],
      ["GET stream", () => get(`/api/realtime/stream?channels=session:${sid}`)],
    ];
    const rows = [];
    for (const [name, run] of matrix) {
      const res = await run();
      rows.push({
        name,
        status: res.status,
        code: res.status === 409 ? ((await res.json()) as { code: string }).code : null,
      });
    }
    // 100%: not one row is anything else than 409 SESSION_CLOSED.
    expect(rows.filter((r) => r.status !== 409 || r.code !== "SESSION_CLOSED")).toEqual([]);
    expect(rows).toHaveLength(matrix.length);
    expect(counts()).toEqual(before);
    expect(provider.calls).toHaveLength(0); // the assistant never reached the provider (BR30.1)

    // The unused QR code of the closed session: join is refused and no device is created.
    const join = await h.call("POST", `/api/join/${spareCode}`, { body: {} });
    expect(join.status).toBe(409);
    expect(((await join.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    expect(counts()).toEqual(before);
  });

  test("BR42.1 staff writing for the closed session are refused too (waiter order, manager invite, manager cancel)", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    const before = counts();
    const calls: Promise<Response>[] = [
      h.call("POST", `/api/sessions/${m.sessionId}/cart/lines`, {
        cookie: staff.waiter,
        body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
      }),
      h.call("POST", `/api/sessions/${m.sessionId}/join-codes`, { cookie: staff.manager }),
      h.call("POST", `/api/items/${m.tea.orderItemId}/cancel`, {
        cookie: staff.manager,
        body: { expectedStatus: "New", version: 1 },
      }),
      h.call("POST", `/api/items/${m.tea.orderItemId}/cancel-requests`, {
        cookie: staff.waiter,
        body: { expectedStatus: "Cooking", version: m.tea.version + 1 },
      }),
      confirmOver(h, m.sessionId, staff.owner, { fingerprint: p.fingerprint }),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(409);
      expect(((await res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    }
    expect(counts()).toEqual(before);
  });

  test("AC6.1.3 BR42.1 the check is by session: 1-B of the same table keeps ordering, reading and asking", async () => {
    const a = await mixedSession(h, staff, 0);
    const b = await h.openSession(0, staff.manager);
    const guestB = (await h.join(b.code)).cookie;
    const p = await previewOf(h, a.sessionId, staff.manager);
    await confirmOver(h, a.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(a.tea, a.rolls),
    });
    expect(await orderOverHttp(h, guestB, b.sessionId, [{ dish: 0 }])).toHaveLength(1);
    expect((await h.call("GET", `/api/sessions/${b.sessionId}/cart`, { cookie: guestB })).status).toBe(200);
    expect((await h.call("GET", "/api/menu", { cookie: guestB })).status).toBe(200);
    // ...and device A cannot touch session B either.
    const cross = await h.call("GET", `/api/sessions/${b.sessionId}/cart`, { cookie: a.guest });
    expect(cross.status).toBe(409);
  });

  test("BR43.1 kitchen and waiter still advance, go back and Remake a Take away item after checkout; nobody cancels it", async () => {
    const m = await mixedSession(h, staff);
    const p = await previewOf(h, m.sessionId, staff.manager);
    await confirmOver(h, m.sessionId, staff.manager, {
      fingerprint: p.fingerprint,
      decisions: decisionsFor(m.tea, m.rolls),
    });
    const item = h.services.core.ordering
      .listSessionItems(h.fx.database.db, m.sessionId)
      .find((i) => i.orderItemId === m.tea.orderItemId);
    if (!item) throw new Error("no item");
    expect(item.takeAway).toBe(true);
    const step = async (cookie: string, action: string, status: string, version: number) =>
      (
        await h.call("POST", `/api/items/${m.tea.orderItemId}/${action}`, {
          cookie,
          body: { expectedStatus: status, version },
        })
      ).json() as Promise<{ status: string; version: number; takeAway: boolean }>;
    const ready = await step(staff.kitchen, "advance", "Cooking", item.version);
    expect(ready).toMatchObject({ status: "Ready", takeAway: true });
    const served = await step(staff.waiter, "advance", "Ready", ready.version);
    expect(served.status).toBe("Served");
    const back = await step(staff.waiter, "revert", "Served", served.version);
    expect(back).toMatchObject({ status: "Ready", takeAway: true });
    const remade = await step(staff.kitchen, "remake", "Ready", back.version);
    expect(remade.status).toBe("Cooking");
    for (const cookie of [staff.manager, staff.waiter, staff.owner]) {
      const res = await h.call("POST", `/api/items/${m.tea.orderItemId}/cancel`, {
        cookie,
        body: { expectedStatus: "New", version: remade.version },
      });
      expect([409, 403]).toContain(res.status);
    }
    const kitchenCancel = await h.call("POST", `/api/items/${m.tea.orderItemId}/cancel-requests`, {
      cookie: staff.waiter,
      body: { expectedStatus: "Cooking", version: remade.version },
    });
    expect(kitchenCancel.status).toBe(409);
  });
});
