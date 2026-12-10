import { beforeEach, describe, expect, test } from "bun:test";
import type { Actor } from "@app/contracts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError, type OpenedSession, openWithGuest } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const add = (dish: number, quantity = 1, note?: string, actor: Actor = s.guest, session = s) =>
  fx.database.writeTx((tx) =>
    fx.core.sharedCart.addLine(tx, actor, session.sessionId, {
      dishId: fx.dishes[dish]?.id ?? "",
      quantity,
      ...(note === undefined ? {} : { note }),
    }),
  );
const cart = (session = s) => fx.core.sharedCart.getCart(fx.database.db, session.sessionId);
const patch = (lineId: string, p: { quantity?: number; note?: string }) =>
  fx.database.writeTx((tx) => fx.core.sharedCart.updateLine(tx, s.guest, s.sessionId, lineId, p));
const remove = (lineId: string, session = s) =>
  fx.database.writeTx((tx) => fx.core.sharedCart.removeLine(tx, s.guest, session.sessionId, lineId));

/** A second guest joins the open session with a fresh code. */
function secondGuest(): Actor {
  const code = fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, s.guest, s.sessionId));
  const joined = fx.database.writeTx((tx) => fx.core.tableSessions.join(tx, code.code, undefined, false));
  return { kind: "device", id: joined.guestDeviceId, role: "Guest", sessionId: s.sessionId };
}

describe("U4 SharedCart", () => {
  test("BR20.8 two adds of one dish are two lines with their own quantity and no 20-per-dish overflow", () => {
    add(0, 15);
    add(0, 15);
    expect(cart().lines.map((l) => l.quantity)).toEqual([15, 15]);
    expect(cart().lines[0]?.cartLineId).not.toBe(cart().lines[1]?.cartLineId);
  });

  test("BR20.1 a patch that changes nothing returns the cart with no version bump and no event", () => {
    const line = add(0, 2, "x").lines[0];
    const v = cart().version;
    const events = captureEvents(fx);
    const same = patch(line?.cartLineId ?? "", { quantity: 2, note: " x " }); // trimmed note equals the stored one
    expect(same.version).toBe(v);
    expect(events).toHaveLength(0);
    patch(line?.cartLineId ?? "", { quantity: 3 });
    expect(cart().version).toBe(v + 1);
    expect(events.map((e) => e.type)).toEqual(["cart.changed"]);
  });

  test("BR20.1 a rejected operation (validation, unavailable dish) does not change the version", () => {
    const line = add(0).lines[0];
    const v = cart().version;
    expectDomainError(() => patch(line?.cartLineId ?? "", { quantity: 21 }), "VALIDATION_FAILED");
    fx.database.sqlite.run("UPDATE dish SET sold_out = 1 WHERE dish_id = ?", [fx.dishes[1]?.id ?? ""]);
    expectDomainError(() => add(1), "DISH_UNAVAILABLE");
    expect(cart().version).toBe(v);
  });

  test("BR20.4 removing a line bumps the version, emits cart.changed, and any guest of the session may do it", () => {
    const other = secondGuest();
    const line = add(0, 1, undefined, s.guest).lines[0];
    const events = captureEvents(fx);
    const v = cart().version;
    const after = fx.database.writeTx((tx) =>
      fx.core.sharedCart.removeLine(tx, other, s.sessionId, line?.cartLineId ?? ""),
    );
    expect(after.lines).toHaveLength(0);
    expect(after.version).toBe(v + 1);
    expect(events[0]?.type).toBe("cart.changed");
  });

  test("BR20.5 patching or removing a gone line gives CART_LINE_REMOVED with the current cart in details", () => {
    const line = add(0).lines[0];
    add(1);
    remove(line?.cartLineId ?? "");
    for (const run of [
      () => patch(line?.cartLineId ?? "", { quantity: 2 }),
      () => remove(line?.cartLineId ?? ""),
    ]) {
      const error = expectDomainError(run, "CART_LINE_REMOVED");
      const details = error.details as { cart: { lines: unknown[]; version: number } };
      expect(details.cart.lines).toHaveLength(1);
      expect(details.cart.version).toBe(cart().version);
    }
  });

  test("BR20.7 addedBy shows Guest N by join order and a generic staff role, never an id or display name", () => {
    const second = secondGuest();
    add(0, 1, undefined, s.guest);
    add(1, 1, undefined, second);
    add(2, 1, undefined, fx.actors.waiter);
    add(3, 1, undefined, fx.actors.owner);
    const labels = cart().lines.map((l) => l.addedBy);
    expect(labels).toEqual([
      { kind: "device", label: "Guest 1" },
      { kind: "device", label: "Guest 2" },
      { kind: "staff", label: "Waiter" },
      { kind: "staff", label: "Manager" }, // SuperAdmin reads as Manager
    ]);
    const json = JSON.stringify(cart());
    expect(json).not.toContain(s.guest.id);
    expect(json).not.toContain("(test)"); // the staff displayName
    // PATCH keeps the original adder.
    patch(cart().lines[1]?.cartLineId ?? "", { quantity: 4 });
    expect(cart().lines[1]?.addedBy.label).toBe("Guest 2");
  });

  test("BR20.11 a line id of another session is CART_LINE_REMOVED and the other cart is untouched", () => {
    const other = openWithGuest(fx, 1);
    const foreign = add(0, 1, undefined, other.guest, other).lines[0];
    add(1);
    const error = expectDomainError(
      () => patch(foreign?.cartLineId ?? "", { quantity: 3 }),
      "CART_LINE_REMOVED",
    );
    expect((error.details as { cart: { sessionId: string } }).cart.sessionId).toBe(s.sessionId);
    expect(cart(other).lines).toHaveLength(1);
    expect(cart(other).lines[0]?.quantity).toBe(1);
    expect(cart().lines).toHaveLength(1);
  });

  test("BR20.9 there is no cap on the number of lines (30 lines are accepted)", () => {
    for (let i = 0; i < 30; i++) add(i % 6);
    expect(cart().lines).toHaveLength(30);
  });

  test("BR20.6 two edits of different fields both survive; the last quantity wins", () => {
    const line = add(0, 2).lines[0];
    patch(line?.cartLineId ?? "", { quantity: 5 });
    patch(line?.cartLineId ?? "", { note: "less spicy" });
    patch(line?.cartLineId ?? "", { quantity: 3 });
    expect(cart().lines[0]).toMatchObject({ quantity: 3, note: "less spicy" });
  });
});
