import { beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError, type OpenedSession, openWithGuest } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const add = (dish: number, quantity = 1) =>
  fx.database.writeTx((tx) =>
    fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, { dishId: fx.dishes[dish]?.id ?? "", quantity }),
  );
const submit = (version: number, key: string = crypto.randomUUID()) =>
  fx.database.writeTx((tx) => fx.core.sharedCart.submit(tx, s.guest, s.sessionId, key, version));
const orders = () =>
  fx.database.db.select().from(schema.order).where(eq(schema.order.sessionId, s.sessionId)).all();
const cart = () => fx.core.sharedCart.getCart(fx.database.db, s.sessionId);

describe("U4 Ordering and submit", () => {
  test("BR20.2 a matching cartVersion creates one order, empties the cart and raises the version", () => {
    add(0, 2);
    const v = cart().version;
    const created = submit(v);
    expect(created.created).toBe(true);
    expect(created.items).toHaveLength(1);
    expect(cart().lines).toHaveLength(0);
    expect(cart().version).toBe(v + 1);
  });

  test("BR20.2 a stale cartVersion gives CART_CHANGED with the current cart and creates nothing", () => {
    add(0);
    const stale = cart().version;
    add(1); // another device changed the cart after the confirm box opened
    const events = captureEvents(fx);
    const error = expectDomainError(() => submit(stale), "CART_CHANGED");
    const current = (error.details as { cart: { lines: unknown[]; version: number } }).cart;
    expect(current.lines).toHaveLength(2);
    expect(current.version).toBe(cart().version);
    expect(orders()).toHaveLength(0);
    expect(events).toHaveLength(0);
  });

  test("BR20.3 a device that sends late after another one already sent gets CART_CHANGED, not a second order", () => {
    add(0);
    const v = cart().version;
    submit(v);
    expectDomainError(() => submit(v), "CART_CHANGED"); // the cart is now empty at a higher version
    expect(orders()).toHaveLength(1);
  });

  test("BR20.3 order of checks: empty cart with the right version is a 400; closed session beats both", () => {
    expectDomainError(() => submit(cart().version), "VALIDATION_FAILED");
    add(0);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(() => submit(0), "SESSION_CLOSED");
  });

  test("BR20.3 the same key replays the stored order even if the cart changed since (no new order)", () => {
    add(0);
    const key = crypto.randomUUID();
    const first = submit(cart().version, key);
    add(2);
    const again = submit(0, key); // wrong version on purpose: the key is looked up first
    expect(again.created).toBe(false);
    expect(again.orderId).toBe(first.orderId);
    expect(orders()).toHaveLength(1);
    expect(cart().lines).toHaveLength(1);
  });

  test("BR20.10 every unavailable dish is listed at once, the message names them, and the cart is not changed", () => {
    add(0);
    add(1);
    add(2);
    for (const i of [0, 2])
      fx.database.sqlite.run("UPDATE dish SET sold_out = 1 WHERE dish_id = ?", [fx.dishes[i]?.id ?? ""]);
    const v = cart().version;
    const error = expectDomainError(() => submit(v), "DISH_UNAVAILABLE");
    expect((error.details as { dishIds: string[] }).dishIds.sort()).toEqual(
      [fx.dishes[0]?.id ?? "", fx.dishes[2]?.id ?? ""].sort(),
    );
    expect(error.message).toContain("are no longer available");
    expect(error.message).toContain(fx.dishes[0]?.name ?? "?");
    expect(cart().lines).toHaveLength(3);
    expect(cart().version).toBe(v);
    expect(orders()).toHaveLength(0);
  });

  test("BR20.10 one unavailable dish gets the single-dish message", () => {
    add(0);
    fx.database.sqlite.run("UPDATE dish SET hidden = 1 WHERE dish_id = ?", [fx.dishes[0]?.id ?? ""]);
    const error = expectDomainError(() => submit(cart().version), "DISH_UNAVAILABLE");
    expect(error.message).toBe(`${fx.dishes[0]?.name} is no longer available`);
  });

  test("NFR4.9 two sends with the same cartVersion from two devices in turn make exactly one order", () => {
    add(0);
    const v = cart().version;
    const results = [0, 1].map(() => {
      try {
        return submit(v).orderId;
      } catch (e) {
        return (e as { code: string }).code;
      }
    });
    expect(results.filter((r) => r !== "CART_CHANGED")).toHaveLength(1);
    expect(orders()).toHaveLength(1);
  });
});
