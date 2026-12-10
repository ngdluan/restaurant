import { beforeEach, describe, expect, test } from "bun:test";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError, type OpenedSession, openWithGuest } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const add = (dish: number, quantity: number, note?: string) =>
  fx.database.writeTx((tx) =>
    fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, {
      dishId: fx.dishes[dish]?.id ?? "",
      quantity,
      ...(note === undefined ? {} : { note }),
    }),
  );
const cart = () => fx.core.sharedCart.getCart(fx.database.db, s.sessionId);

describe("U1 SharedCart", () => {
  test("BR4.2 quantity must be 1-20 and a note at most 200 characters", () => {
    expectDomainError(() => add(0, 0), "VALIDATION_FAILED");
    expectDomainError(() => add(0, 21), "VALIDATION_FAILED");
    expectDomainError(() => add(0, 1, "x".repeat(201)), "VALIDATION_FAILED");
    expect(add(0, 1).lines).toHaveLength(1);
    expect(add(1, 20, "x".repeat(200)).lines).toHaveLength(2);
    expect(cart().lines.map((l) => l.quantity)).toEqual([1, 20]);
  });

  test("BR20.8 (U4 replaces BR4.3) the same dish added twice is two separate lines, never merged", () => {
    add(0, 2);
    add(0, 3);
    expect(cart().lines.map((l) => l.quantity)).toEqual([2, 3]);
    add(0, 1, "no onions");
    expect(cart().lines).toHaveLength(3);
    // The limit of 20 is per line: 16 more of the same dish is just another line.
    expect(add(0, 16).lines).toHaveLength(4);
  });

  test("BR4.3 every change raises the version by one and emits cart.changed on the session channel", () => {
    const events = captureEvents(fx);
    const v0 = cart().version;
    add(0, 1);
    add(1, 1);
    expect(cart().version).toBe(v0 + 2);
    expect(events.map((e) => e.type)).toEqual(["cart.changed", "cart.changed"]);
    expect(events[0]?.channels).toEqual([`session:${s.sessionId}`]);
  });

  test("BR4.3 editing quantity and note works, last write wins, and the price comes from the dish", () => {
    const line = add(0, 1).lines[0];
    const edit = (patch: { quantity?: number; note?: string }) =>
      fx.database.writeTx((tx) =>
        fx.core.sharedCart.updateLine(tx, s.guest, s.sessionId, line?.cartLineId ?? "", patch),
      );
    edit({ quantity: 4 });
    edit({ quantity: 2, note: "extra herbs" });
    const after = cart().lines[0];
    expect(after?.quantity).toBe(2);
    expect(after?.note).toBe("extra herbs");
    expect(after?.unitPrice).toBe(65000);
    expectDomainError(() => edit({ quantity: 0 }), "VALIDATION_FAILED");
  });

  test("BR4.3 editing or removing a line another device already removed gives CART_LINE_REMOVED", () => {
    const line = add(0, 1).lines[0];
    fx.database.writeTx((tx) =>
      fx.core.sharedCart.removeLine(tx, s.guest, s.sessionId, line?.cartLineId ?? ""),
    );
    expect(cart().lines).toHaveLength(0);
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.sharedCart.updateLine(tx, s.guest, s.sessionId, line?.cartLineId ?? "", { quantity: 2 }),
        ),
      "CART_LINE_REMOVED",
    );
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.sharedCart.removeLine(tx, s.guest, s.sessionId, line?.cartLineId ?? ""),
        ),
      "CART_LINE_REMOVED",
    );
  });

  test("BR8.5 BR4.1 a closed session and an unavailable dish both refuse the add and leave the cart unchanged", () => {
    add(0, 1);
    // Sold-out dish.
    fx.database.sqlite.run("UPDATE dish SET sold_out = 1 WHERE dish_id = ?", [fx.dishes[2]?.id ?? ""]);
    expectDomainError(() => add(2, 1), "DISH_UNAVAILABLE");
    expect(cart().lines).toHaveLength(1);
    // Closed session.
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(() => add(0, 1), "SESSION_CLOSED");
    expect(cart().lines).toHaveLength(1);
  });
});
