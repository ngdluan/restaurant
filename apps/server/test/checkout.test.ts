import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { createHarness, type Harness, type ItemView, orderOverHttp, serveOverHttp } from "./helpers.ts";

let h: Harness;
let manager: string;
let kitchen: string;
let waiter: string;
beforeEach(async () => {
  h = await createHarness();
  manager = await h.login("manager");
  kitchen = await h.login("kitchen");
  waiter = await h.login("waiter");
});
afterEach(() => h.close());

interface Preview {
  total: number;
  fingerprint: string;
  canConfirm: boolean;
  blockedReason: string | null;
  items: ItemView[];
}
const preview = async (sessionId: string, cookie = manager) =>
  (await (await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie })).json()) as Preview;
const confirm = (sessionId: string, fingerprint: string, cookie = manager) =>
  h.call("POST", `/api/sessions/${sessionId}/checkout`, { cookie, body: { fingerprint } });
const cancel = (guest: string, item: ItemView) =>
  h.call("POST", `/api/items/${item.orderItemId}/cancel`, {
    cookie: guest,
    body: { expectedStatus: "New", version: item.version },
  });

async function sessionWithServedOrder() {
  const { sessionId, code } = await h.openSession(0, manager);
  const guest = (await h.join(code)).cookie;
  // 2 x Phở Bò 65 000 + 1 x Bún Chả 60 000 + 3 x Cà Phê 30 000 = 280 000
  const items = await orderOverHttp(h, guest, sessionId, [
    { dish: 0, quantity: 2 },
    { dish: 1 },
    { dish: 4, quantity: 3 },
  ]);
  for (const item of items) await serveOverHttp(h, kitchen, waiter, item);
  return { sessionId, guest, items };
}

describe("U1 Checkout", () => {
  test("BR8.3 the total equals the hand calculation and the confirmation returns it with the payment method", async () => {
    const { sessionId } = await sessionWithServedOrder();
    const p = await preview(sessionId);
    expect(p.total).toBe(2 * 65000 + 60000 + 3 * 30000);
    expect(p.total).toBe(280000);
    expect(p.canConfirm).toBe(true);
    expect(p.blockedReason).toBeNull();
    const res = await confirm(sessionId, p.fingerprint);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ total: 280000, paymentMethod: "Cash at counter" });
    const record = h.fx.database.db.select().from(schema.checkoutRecord).get();
    expect(record).toMatchObject({ sessionId, total: 280000 });
    const session = h.fx.database.db.select().from(schema.tableSession).get();
    expect(session?.status).toBe("closed");
    expect(session?.closedAt).toBeTruthy();
  });

  test("BR8.3 Cancelled items are left out of the total", async () => {
    const { sessionId, guest } = await sessionWithServedOrder();
    const [extra] = await orderOverHttp(h, guest, sessionId, [{ dish: 2, quantity: 2 }]); // 2 x 55 000, still New
    if (!extra) throw new Error("no item");
    expect((await cancel(guest, extra)).status).toBe(200);
    const p = await preview(sessionId);
    expect(p.total).toBe(280000); // the cancelled 110 000 is not counted
    expect(p.canConfirm).toBe(true); // a Cancelled item does not block checkout
    expect((await confirm(sessionId, p.fingerprint)).status).toBe(200);
  });

  test("BR38.1 (U6 replaces BR8.2) unserved items are listed, and confirming without a choice for each is refused", async () => {
    const { sessionId, code } = { ...(await h.openSession(0, manager)) };
    const guest = (await h.join(code)).cookie;
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    if (!item) throw new Error("no item");
    const p = (await preview(sessionId)) as Preview & { unservedItemIds: string[] };
    expect(p.canConfirm).toBe(true);
    expect(p.blockedReason).toBeNull();
    expect(p.unservedItemIds).toEqual([item.orderItemId]);
    const res = await confirm(sessionId, p.fingerprint);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code: string }).code).toBe("VALIDATION_FAILED");
    expect(h.fx.database.db.select().from(schema.tableSession).get()?.status).toBe("open");
    expect(h.fx.database.db.select().from(schema.checkoutRecord).all()).toHaveLength(0);
    // A guest can still order (the session is open).
    expect((await orderOverHttp(h, guest, sessionId, [{ dish: 1 }])).length).toBe(1);
  });

  test("BR8.3 a stale fingerprint gives ORDER_CHANGED and a session with no orders checks out for 0", async () => {
    const { sessionId, guest } = await sessionWithServedOrder();
    const before = await preview(sessionId);
    const [extra] = await orderOverHttp(h, guest, sessionId, [{ dish: 5 }]);
    if (!extra) throw new Error("no item");
    await serveOverHttp(h, kitchen, waiter, extra);
    const stale = await confirm(sessionId, before.fingerprint);
    expect(stale.status).toBe(409);
    expect(((await stale.json()) as { code: string }).code).toBe("ORDER_CHANGED");
    const empty = await h.openSession(1, manager);
    const p = await preview(empty.sessionId);
    expect(p).toMatchObject({ total: 0, canConfirm: true });
    const done = await confirm(empty.sessionId, p.fingerprint);
    expect(done.status).toBe(200);
    expect(((await done.json()) as { total: number }).total).toBe(0);
  });

  test("BR8.1 only Manager and SuperAdmin may check out; Waiter, Kitchen and guests are refused", async () => {
    const { sessionId, guest } = await sessionWithServedOrder();
    const p = await preview(sessionId);
    for (const cookie of [waiter, kitchen, guest]) {
      const res = await confirm(sessionId, p.fingerprint, cookie);
      expect(res.status).toBe(403);
      const view = await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie });
      expect(view.status).toBe(403);
    }
    expect(h.fx.database.db.select().from(schema.tableSession).get()?.status).toBe("open");
    expect((await confirm(sessionId, p.fingerprint, await h.login("owner"))).status).toBe(200);
  });

  test("BR8.4 a failure in the middle of checkout rolls everything back: still open, no record, no event", async () => {
    const { sessionId } = await sessionWithServedOrder();
    const p = await preview(sessionId);
    const seqBefore = h.services.realtime.seqOf("staff");
    const realClose = h.services.core.tableSessions.closeSession.bind(h.services.core.tableSessions);
    h.services.core.tableSessions.closeSession = () => {
      throw new Error("disk full");
    };
    const failed = await confirm(sessionId, p.fingerprint);
    expect(failed.status).toBe(500);
    expect(((await failed.json()) as { code: string }).code).toBe("CHECKOUT_FAILED"); // U6 (BR41.2)
    expect(h.fx.database.db.select().from(schema.checkoutRecord).all()).toHaveLength(0);
    expect(h.fx.database.db.select().from(schema.tableSession).get()?.status).toBe("open");
    expect(h.services.realtime.seqOf("staff")).toBe(seqBefore);
    expect(
      h.fx.database.db
        .select()
        .from(schema.idempotencyRecord)
        .all()
        .filter((r) => r.status >= 500),
    ).toHaveLength(0);
    // The same request succeeds once the fault is gone.
    h.services.core.tableSessions.closeSession = realClose;
    expect((await confirm(sessionId, p.fingerprint)).status).toBe(200);
  });

  test("BR8.5 NFR5.1 after checkout every write of the session is refused with SESSION_CLOSED, even racing the checkout", async () => {
    const { sessionId, guest, items } = await sessionWithServedOrder();
    const p = await preview(sessionId);

    // Race: one checkout and a burst of cart writes from the guest, started together.
    const adds = Array.from({ length: 8 }, (_, i) =>
      h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: guest,
        body: { dishId: h.fx.dishes[3]?.id, quantity: 1, note: `race ${i}` },
      }),
    );
    const results = await Promise.all([confirm(sessionId, p.fingerprint), ...adds]);
    expect(results[0]?.status).toBe(200);
    const statuses = results.slice(1).map((r) => r.status);
    for (const status of statuses) expect([200, 409]).toContain(status);
    // Every accepted add happened strictly before the session closed: the cart holds exactly those lines.
    const accepted = statuses.filter((s) => s === 200).length;
    const cartLines = h.fx.database.db.select().from(schema.cartLine).all();
    expect(cartLines.length).toBe(accepted);
    const closedAt = h.fx.database.db.select().from(schema.tableSession).get()?.status;
    expect(closedAt).toBe("closed");

    // Afterwards every write is refused (guest device and staff alike).
    const writes: Promise<Response>[] = [
      h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: guest,
        body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
      }),
      h.call("POST", `/api/sessions/${sessionId}/orders`, { cookie: guest, body: { cartVersion: 0 } }),
      h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: guest }),
      h.call("POST", `/api/items/${items[0]?.orderItemId}/cancel`, {
        cookie: guest,
        body: { expectedStatus: "New", version: 1 },
      }),
      h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: waiter,
        body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
      }),
      h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: manager }),
      h.call("POST", `/api/sessions/${sessionId}/orders`, { cookie: manager, body: { cartVersion: 0 } }),
      confirm(sessionId, p.fingerprint, await h.login("owner")),
    ];
    for (const res of await Promise.all(writes)) {
      expect(res.status).toBe(409);
      expect(((await res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    }
    // The QR codes of the closed session no longer work.
    const code = h.fx.database.db
      .select()
      .from(schema.joinCode)
      .all()
      .find((c) => c.sessionId === sessionId);
    expect(code?.invalidatedAt ?? code?.usedAt).toBeTruthy();
  });

  test("BR8.4 session 1-B of the same table is not affected by the checkout of 1-A", async () => {
    const { sessionId } = await sessionWithServedOrder();
    const b = await h.openSession(0, manager);
    const guestB = (await h.join(b.code)).cookie;
    const p = await preview(sessionId);
    expect((await confirm(sessionId, p.fingerprint)).status).toBe(200);
    const items = await orderOverHttp(h, guestB, b.sessionId, [{ dish: 0 }]);
    expect(items).toHaveLength(1);
    expect(items[0]?.status).toBe("New");
    const tables = (await (await h.call("GET", "/api/tables", { cookie: manager })).json()) as {
      name: string;
      openSessions: { label: string }[];
    }[];
    expect(tables.find((t) => t.name === "1")?.openSessions.map((s) => s.label)).toEqual(["1-B"]);
    // A new session on the table reuses the freed letter A.
    expect((await h.openSession(0, manager)).label).toBe("1-A");
  });
});
