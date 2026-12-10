// NFR5.9: an order racing a checkout is either in the recorded total (checkout refused with ORDER_CHANGED, then the
// manager confirms again) or refused with SESSION_CLOSED. Never an accepted order that the total misses, and never
// an order accepted after the session closed. Fake data only.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { confirmOver, loginAll, previewOf, type Staff } from "./checkout-http.ts";
import { createHarness, type Harness, type ItemView, orderOverHttp, serveOverHttp } from "./helpers.ts";

let h: Harness;
let staff: Staff;
beforeEach(async () => {
  h = await createHarness();
  staff = await loginAll(h);
});
afterEach(() => h.close());

const db = () => h.fx.database.db;

/** Independent total of a session: plain rows, not `checkoutTotal`. */
function sessionTotal(sessionId: string): number {
  const items = db()
    .select()
    .from(schema.itemProgress)
    .where(eq(schema.itemProgress.sessionId, sessionId))
    .all();
  const prices = new Map(
    db()
      .select()
      .from(schema.orderItem)
      .all()
      .map((i) => [i.orderItemId, i.unitPrice]),
  );
  return items
    .filter((i) => i.status !== "Cancelled")
    .reduce((sum, i) => sum + (prices.get(i.orderItemId) ?? 0) * i.quantity, 0);
}

describe("U6 checkout against a racing order (NFR5.9)", () => {
  test("30 rounds with different timings: the order is in the total or refused, never lost and never late", async () => {
    const tally = { orderFirst: 0, checkoutFirst: 0 };
    for (let round = 0; round < 30; round++) {
      const { sessionId, code } = await h.openSession(round % 2, staff.manager);
      const guest = (await h.join(code)).cookie;
      const [first] = await orderOverHttp(h, guest, sessionId, [{ dish: 1 }]); // 60 000, Served below
      await serveOverHttp(h, staff.kitchen, staff.waiter, first as ItemView);
      const p = await previewOf(h, sessionId, staff.manager);
      // The racing guest: add a line and send it (one New item of 55 000).
      const guestRun = async () => {
        const add = await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
          cookie: guest,
          body: { dishId: h.fx.dishes[2]?.id, quantity: 1 },
        });
        if (add.status !== 200) return add.status;
        const cart = (await (
          await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })
        ).json()) as { version: number };
        return (
          await h.call("POST", `/api/sessions/${sessionId}/orders`, {
            cookie: guest,
            body: { cartVersion: cart.version },
          })
        ).status;
      };
      const checkoutRun = () => confirmOver(h, sessionId, staff.manager, { fingerprint: p.fingerprint });
      const delay = round % 3; // 0: guest starts first, 1: together, 2: checkout starts first
      const [orderStatus, checkout] =
        delay === 2
          ? ((await Promise.all([Bun.sleep(1).then(guestRun), checkoutRun()])) as [number, Response])
          : delay === 1
            ? await Promise.all([guestRun(), checkoutRun()])
            : await Promise.all([guestRun(), Bun.sleep(1).then(checkoutRun)]);

      const session = db()
        .select()
        .from(schema.tableSession)
        .where(eq(schema.tableSession.sessionId, sessionId))
        .get();
      const orders = db().select().from(schema.order).where(eq(schema.order.sessionId, sessionId)).all();
      const record = db()
        .select()
        .from(schema.checkoutRecord)
        .where(eq(schema.checkoutRecord.sessionId, sessionId))
        .get();
      if (checkout.status === 200) {
        tally.checkoutFirst += 1;
        // Checkout won: the guest's order can only have been refused, and the total is the Served item alone.
        expect(orderStatus).not.toBe(201);
        expect(orders).toHaveLength(1);
        expect(record?.total).toBe(60000);
        expect(session?.status).toBe("closed");
      } else {
        tally.orderFirst += 1;
        // The order won: checkout saw a different fingerprint and changed nothing.
        expect(orderStatus).toBe(201);
        expect(checkout.status).toBe(409);
        expect(((await checkout.json()) as { code: string }).code).toBe("ORDER_CHANGED");
        expect(record).toBeUndefined();
        expect(session?.status).toBe("open");
        // The manager reviews and cancels the new item at checkout: the total is exactly what the rows say.
        const fresh = await previewOf(h, sessionId, staff.manager);
        expect(fresh.unservedItemIds).toHaveLength(1);
        const again = await confirmOver(h, sessionId, staff.manager, {
          fingerprint: fresh.fingerprint,
          expectedTotal: 60000 + 55000,
          decisions: fresh.unservedItemIds.map((orderItemId) => ({ orderItemId, choice: "takeAway" })),
        });
        expect(again.status).toBe(200);
        expect(
          db()
            .select()
            .from(schema.checkoutRecord)
            .where(eq(schema.checkoutRecord.sessionId, sessionId))
            .get()?.total,
        ).toBe(115000);
      }
      // In both outcomes: the recorded total equals the rows, and no order is dated after the closing.
      const final = db()
        .select()
        .from(schema.checkoutRecord)
        .where(eq(schema.checkoutRecord.sessionId, sessionId))
        .get();
      expect(final?.total).toBe(sessionTotal(sessionId));
      const closedAt =
        db().select().from(schema.tableSession).where(eq(schema.tableSession.sessionId, sessionId)).get()
          ?.closedAt ?? "";
      for (const o of db().select().from(schema.order).where(eq(schema.order.sessionId, sessionId)).all())
        expect(o.createdAt <= closedAt).toBe(true);
    }
    expect(tally.orderFirst + tally.checkoutFirst).toBe(30);
    // The timings really produce both outcomes, so both branches above ran.
    expect(tally.orderFirst).toBeGreaterThan(0);
    expect(tally.checkoutFirst).toBeGreaterThan(0);
  });

  test("a burst of 8 orders against one checkout: every accepted order is counted or refused, none after the close", async () => {
    const { sessionId, code } = await h.openSession(0, staff.manager);
    const guest = (await h.join(code)).cookie;
    const [first] = await orderOverHttp(h, guest, sessionId, [{ dish: 5 }]);
    await serveOverHttp(h, staff.kitchen, staff.waiter, first as ItemView);
    const p = await previewOf(h, sessionId, staff.manager);
    const burst = Array.from({ length: 8 }, async () => {
      const add = await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: guest,
        body: { dishId: h.fx.dishes[3]?.id, quantity: 1 },
      });
      return add.status;
    });
    const [checkout, ...adds] = await Promise.all([
      confirmOver(h, sessionId, staff.manager, { fingerprint: p.fingerprint }),
      ...burst,
    ]);
    // Cart lines are not orders, so the checkout is unaffected; accepted adds happened before the close.
    expect(checkout?.status).toBe(200);
    for (const status of adds) expect([200, 409]).toContain(status);
    expect(db().select().from(schema.cartLine).all()).toHaveLength(adds.filter((s) => s === 200).length);
    expect(db().select().from(schema.checkoutRecord).get()?.total).toBe(10000);
    expect(db().select().from(schema.order).all()).toHaveLength(1);
  });

  test("two checkouts of two different sessions at once do not disturb each other", async () => {
    const make = async (table: number, dish: number) => {
      const { sessionId, code } = await h.openSession(table, staff.manager);
      const guest = (await h.join(code)).cookie;
      const [item] = await orderOverHttp(h, guest, sessionId, [{ dish }]);
      await serveOverHttp(h, staff.kitchen, staff.waiter, item as ItemView);
      return { sessionId, fingerprint: (await previewOf(h, sessionId, staff.manager)).fingerprint };
    };
    const a = await make(0, 0);
    const b = await make(1, 1);
    const res = await Promise.all([
      confirmOver(h, a.sessionId, staff.manager, { fingerprint: a.fingerprint }),
      confirmOver(h, b.sessionId, staff.owner, { fingerprint: b.fingerprint }),
    ]);
    expect(res.map((r) => r.status)).toEqual([200, 200]);
    expect(
      db()
        .select()
        .from(schema.checkoutRecord)
        .all()
        .map((r) => r.total)
        .sort(),
    ).toEqual([60000, 65000]);
  });
});
