import { beforeEach, describe, expect, test } from "bun:test";
import { DomainError, type OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { assertCheckoutInvariants, confirm, previewOf, sessionWith, snapshot } from "./checkout-scenario.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});

const record = () => fx.database.db.select().from(schema.checkoutRecord).get();
const sessionStatus = () => fx.database.db.select().from(schema.tableSession).get()?.status;

/** The AC6.2.1 case: Tra Da (10 000, Cooking) Take away, Goi Cuon (40 000, New) Cancel, Pho (65 000) Served. */
function mixed() {
  const { s, items } = sessionWith(fx, [
    { dish: 0, to: "Served" }, // 65 000
    { dish: 5, to: "Cooking" }, // 10 000 -> Take away
    { dish: 3, to: "New" }, // 40 000 -> Cancel
  ]);
  const [pho, tea, rolls] = items as [OrderItemView, OrderItemView, OrderItemView];
  return { s, pho, tea, rolls };
}

describe("U6 Checkout preview (BR38)", () => {
  test("BR38.1 unserved items are listed, not blocking; canConfirm follows the session status", () => {
    const { s, pho, tea, rolls } = mixed();
    const p = previewOf(fx, s.sessionId);
    expect(p.canConfirm).toBe(true);
    expect(p.blockedReason).toBeNull();
    expect([...p.unservedItemIds].sort()).toEqual([tea.orderItemId, rolls.orderItemId].sort());
    expect(p.unservedItemIds).not.toContain(pho.orderItemId);
    expect(p.total).toBe(65000 + 10000 + 40000);
  });

  test("BR38.1 a session with no orders has an empty list and can be confirmed for 0 (AC6.1.4)", () => {
    const { s } = sessionWith(fx, []);
    const p = previewOf(fx, s.sessionId);
    expect(p).toMatchObject({ total: 0, unservedItemIds: [], canConfirm: true, blockedReason: null });
    expect(confirm(fx, s.sessionId).result.total).toBe(0);
    expect(sessionStatus()).toBe("closed");
  });

  test("BR38.1 a closed session shows canConfirm false and a reason", () => {
    const { s } = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    confirm(fx, s.sessionId);
    const p = previewOf(fx, s.sessionId);
    expect(p.canConfirm).toBe(false);
    expect(p.blockedReason).toBe("This session is closed");
  });
});

describe("U6 Checkout.confirm with decisions (BR39-BR41)", () => {
  test("AC6.2.1 Take away keeps and charges, Cancel is not charged; record, items and events agree", () => {
    const { s, pho, tea, rolls } = mixed();
    const events = captureEvents(fx);
    const out = confirm(fx, s.sessionId, [
      { orderItemId: tea.orderItemId, choice: "takeAway" },
      { orderItemId: rolls.orderItemId, choice: "cancel" },
    ]);
    expect(out.result).toMatchObject({ total: 65000 + 10000, paymentMethod: "Cash at counter" });
    expect(out.counts).toEqual({ total: 75000, takeAway: 1, cancel: 1, superseded: 0 });
    const rec = record();
    expect(rec?.total).toBe(75000);
    expect(rec?.itemDecisions).toEqual([
      {
        orderItemId: tea.orderItemId,
        choice: "takeAway",
        statusAtCheckout: "Cooking",
        dishName: tea.dishName,
        quantity: 1,
        unitPrice: 10000,
      },
      {
        orderItemId: rolls.orderItemId,
        choice: "cancel",
        statusAtCheckout: "New",
        dishName: rolls.dishName,
        quantity: 1,
        unitPrice: 40000,
      },
    ]);
    const views = fx.core.ordering.listSessionItems(fx.database.db, s.sessionId);
    const byId = new Map(views.map((v) => [v.orderItemId, v]));
    expect(byId.get(tea.orderItemId)).toMatchObject({ status: "Cooking", takeAway: true });
    expect(byId.get(rolls.orderItemId)?.status).toBe("Cancelled");
    expect(byId.get(pho.orderItemId)?.status).toBe("Served");
    // BR44.1: item events first, session.closed last.
    expect(events.map((e) => e.type)).toEqual(["item.changed", "item.changed", "session.closed"]);
    assertCheckoutInvariants(fx, s.sessionId);
    // K1 keeps Tra Da with the flag; the cancelled ticket is gone.
    const tickets = fx.core.views.kitchenState(fx.database.db).tickets;
    expect(tickets.flatMap((t) => t.items.map((i) => [i.dishName, i.takeAway]))).toContainEqual([
      tea.dishName,
      true,
    ]);
    expect(tickets.flatMap((t) => t.items.map((i) => i.orderItemId))).not.toContain(rolls.orderItemId);
  });

  test("BR38.3 every choice combination gives the hand-calculated total and keeps the invariants", () => {
    // Items: 65 000 New, 60 000 Cooking, 55 000 Ready; choices cycle through takeAway / cancel.
    const choices = ["takeAway", "cancel"] as const;
    let run = 0;
    for (const a of choices)
      for (const b of choices)
        for (const c of choices) {
          const { s, items } = sessionWith(
            fx,
            [
              { dish: 0, to: "New" },
              { dish: 1, to: "Cooking" },
              { dish: 2, to: "Ready" },
            ],
            run++ % 2,
          );
          const picked = [a, b, c];
          const prices = [65000, 60000, 55000];
          const want = prices.reduce((sum, p, i) => sum + (picked[i] === "cancel" ? 0 : p), 0);
          const out = confirm(
            fx,
            s.sessionId,
            items.map((i, n) => ({ orderItemId: i.orderItemId, choice: picked[n] as "takeAway" | "cancel" })),
          );
          expect(out.result.total).toBe(want);
          assertCheckoutInvariants(fx, s.sessionId);
        }
    expect(run).toBe(8);
  });

  test("AC6.2.1 Cancel of every item leaves total 0 and still closes the session", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "New" }]);
    const out = confirm(
      fx,
      s.sessionId,
      items.map((i) => ({ orderItemId: i.orderItemId, choice: "cancel" })),
    );
    expect(out.result.total).toBe(0);
    expect(sessionStatus()).toBe("closed");
  });

  test("BR40.3 a pending cancel request is superseded by checkout and counted in the outcome", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "Cooking" }]);
    const [item] = items as [OrderItemView];
    fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, fx.actors.waiter, item.orderItemId, {
        expectedStatus: "Cooking",
        version: item.version,
      }),
    );
    const out = confirm(fx, s.sessionId, [{ orderItemId: item.orderItemId, choice: "cancel" }]);
    expect(out.counts.superseded).toBe(1);
    expect(fx.database.db.select().from(schema.cancelRequest).get()?.decision).toBe("superseded");
    assertCheckoutInvariants(fx, s.sessionId);
  });

  test("BR39.3 a stale fingerprint gives ORDER_CHANGED carrying the new preview; nothing changes", () => {
    const { s, tea, rolls } = mixed();
    const before = snapshot(fx);
    const err = expectDomainError(
      () =>
        confirm(
          fx,
          s.sessionId,
          [
            { orderItemId: tea.orderItemId, choice: "takeAway" },
            { orderItemId: rolls.orderItemId, choice: "cancel" },
          ],
          { fingerprint: "stale" },
        ),
      "ORDER_CHANGED",
    );
    expect(err.details).toMatchObject({ total: 115000, canConfirm: true });
    expect((err.details as { unservedItemIds: string[] }).unservedItemIds).toHaveLength(2);
    expect(snapshot(fx)).toBe(before);
  });

  test("BR39.3 a wrong expectedTotal is ORDER_CHANGED; the right one passes; a missing one is skipped", () => {
    const { s, tea, rolls } = mixed();
    const decisions = [
      { orderItemId: tea.orderItemId, choice: "takeAway" as const },
      { orderItemId: rolls.orderItemId, choice: "cancel" as const },
    ];
    const before = snapshot(fx);
    expectDomainError(() => confirm(fx, s.sessionId, decisions, { expectedTotal: 115000 }), "ORDER_CHANGED"); // ignores Cancel
    expectDomainError(() => confirm(fx, s.sessionId, decisions, { expectedTotal: 1 }), "ORDER_CHANGED");
    expect(snapshot(fx)).toBe(before);
    expect(confirm(fx, s.sessionId, decisions, { expectedTotal: 75000 }).result.total).toBe(75000);
  });

  test("BR40.4 a Wait choice gives CHECKOUT_WAIT with the contract sentence and changes nothing", () => {
    const { s, tea, rolls } = mixed();
    const before = snapshot(fx);
    const events = captureEvents(fx);
    const err = expectDomainError(
      () =>
        confirm(fx, s.sessionId, [
          { orderItemId: tea.orderItemId, choice: "wait" },
          { orderItemId: rolls.orderItemId, choice: "cancel" },
        ]),
      "CHECKOUT_WAIT",
    );
    expect(err.message).toBe("Checkout cancelled. Some items are set to Wait.");
    expect(snapshot(fx)).toBe(before);
    expect(events).toHaveLength(0);
    expect(sessionStatus()).toBe("open");
  });

  test("BR40.5 missing, extra, repeated or foreign decisions are VALIDATION_FAILED with fields.decisions", () => {
    const { s, pho, tea, rolls } = mixed();
    const other = sessionWith(fx, [{ dish: 2, to: "New" }], 1);
    const before = snapshot(fx);
    const bad: Parameters<typeof confirm>[2][] = [
      [], // missing both
      [{ orderItemId: tea.orderItemId, choice: "takeAway" }], // missing one
      [
        { orderItemId: tea.orderItemId, choice: "takeAway" },
        { orderItemId: tea.orderItemId, choice: "cancel" },
      ], // repeated
      [
        { orderItemId: tea.orderItemId, choice: "takeAway" },
        { orderItemId: rolls.orderItemId, choice: "cancel" },
        { orderItemId: pho.orderItemId, choice: "cancel" },
      ], // served item
      [
        { orderItemId: tea.orderItemId, choice: "takeAway" },
        { orderItemId: other.items[0]?.orderItemId ?? "", choice: "cancel" },
      ], // other session
      [
        { orderItemId: tea.orderItemId, choice: "takeAway" },
        { orderItemId: "nope", choice: "cancel" },
      ], // unknown
    ];
    for (const decisions of bad) {
      const err = expectDomainError(() => confirm(fx, s.sessionId, decisions), "VALIDATION_FAILED");
      expect(err.details).toHaveProperty("fields.decisions");
    }
    expect(snapshot(fx)).toBe(before);
  });

  test("BR40.5 with nothing unserved, decisions may be absent or empty (U1 behaviour)", () => {
    const a = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    expect(confirm(fx, a.s.sessionId).result.total).toBe(65000);
    const b = sessionWith(fx, [{ dish: 1, to: "Served" }], 1);
    expect(confirm(fx, b.s.sessionId, []).result.total).toBe(60000);
    expect(record()?.itemDecisions).toEqual([]);
  });

  test("BR39.1 Waiter, Kitchen and a guest cannot confirm; the owner (SuperAdmin) can", () => {
    const { s } = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    for (const actor of [fx.actors.waiter, fx.actors.kitchen, s.guest])
      expectDomainError(() => confirm(fx, s.sessionId, undefined, {}, actor), "FORBIDDEN");
    expect(sessionStatus()).toBe("open");
    expect(confirm(fx, s.sessionId, undefined, {}, fx.actors.owner).result.total).toBe(65000);
  });

  test("BR41.3 a second confirmation of the same session is SESSION_CLOSED and adds no second record", () => {
    const { s } = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    const view = previewOf(fx, s.sessionId);
    confirm(fx, s.sessionId);
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.checkout.confirm(tx, fx.actors.manager, s.sessionId, { fingerprint: view.fingerprint }),
        ),
      "SESSION_CLOSED",
    );
    expect(fx.database.db.select().from(schema.checkoutRecord).all()).toHaveLength(1);
  });

  test("BR42.2 the QR codes of the session are invalid afterwards and a new one cannot be made", () => {
    const { s } = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    confirm(fx, s.sessionId);
    expectDomainError(
      () => fx.database.writeTx((tx) => fx.core.tableSessions.join(tx, s.code, undefined, false)),
      "SESSION_CLOSED",
    );
    expectDomainError(
      () =>
        fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, fx.actors.manager, s.sessionId)),
      "SESSION_CLOSED",
    );
  });

  test("BR43.1 a Take away item of the closed session can still advance and go back, but cannot be cancelled", () => {
    const { s, tea, rolls } = mixed();
    confirm(fx, s.sessionId, [
      { orderItemId: tea.orderItemId, choice: "takeAway" },
      { orderItemId: rolls.orderItemId, choice: "cancel" },
    ]);
    const cur = fx.core.ordering
      .listSessionItems(fx.database.db, s.sessionId)
      .find((i) => i.orderItemId === tea.orderItemId) as OrderItemView;
    const ready = fx.database.writeTx((tx) =>
      fx.core.kitchen.advance(tx, fx.actors.kitchen, cur.orderItemId, {
        expectedStatus: cur.status,
        version: cur.version,
      }),
    );
    expect(ready.status).toBe("Ready");
    const cooking = fx.database.writeTx((tx) =>
      fx.core.kitchen.revert(tx, fx.actors.kitchen, ready.orderItemId, {
        expectedStatus: "Ready",
        version: ready.version,
      }),
    );
    expect(cooking).toMatchObject({ status: "Cooking", takeAway: true });
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.kitchen.requestCancel(tx, fx.actors.waiter, cooking.orderItemId, {
            expectedStatus: "Cooking",
            version: cooking.version,
          }),
        ),
      "SESSION_CLOSED",
    );
  });

  test("a DomainError raised in the middle passes through unchanged (not turned into CHECKOUT_FAILED)", () => {
    const { s } = sessionWith(fx, [{ dish: 0, to: "Served" }]);
    fx.core.checkout.hooks.afterStep = (step) => {
      if (step === "record") throw new DomainError("SESSION_CLOSED");
    };
    const err = expectDomainError(() => confirm(fx, s.sessionId), "SESSION_CLOSED");
    expect(err.status).toBe(409);
    expect(sessionStatus()).toBe("open");
  });
});
