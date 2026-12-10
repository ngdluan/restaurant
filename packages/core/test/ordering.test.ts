import { beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { subtotal } from "../src/ordering/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import {
  captureEvents,
  expectDomainError,
  type OpenedSession,
  openWithGuest,
  placeOrder,
} from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const orders = () => fx.database.db.select().from(schema.order).all();
const cart = () => fx.core.sharedCart.getCart(fx.database.db, s.sessionId);

describe("U1 Ordering", () => {
  test("BR5.1 sending the cart creates exactly one order whose items all start New", () => {
    const events = captureEvents(fx);
    const placed = placeOrder(fx, s, [{ dish: 0, quantity: 2 }, { dish: 4 }]);
    expect(placed.items).toHaveLength(2);
    expect(orders()).toHaveLength(1);
    expect(placed.items.every((i) => i.status === "New" && i.version === 1)).toBe(true);
    expect(placed.items[0]?.ticketLabel).toBe("1-A");
    expect(placed.items[0]?.placedByLabel).toBe("by guest");
    const placedEvent = events.find((e) => e.type === "order.placed");
    expect(placedEvent?.channels).toEqual([`session:${s.sessionId}`, "kitchen", "staff"]);
  });

  test("BR5.1 the cart is emptied in the same transaction and its version moves on", () => {
    const events = captureEvents(fx);
    placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    expect(cart().lines).toHaveLength(0);
    expect(cart().version).toBe(3); // 2 adds + 1 clear
    // 2 adds, then order.placed, then the clearing cart.changed.
    expect(events.map((e) => e.type)).toEqual([
      "cart.changed",
      "cart.changed",
      "order.placed",
      "cart.changed",
    ]);
  });

  test("BR5.2 prices and names are frozen: a later price change does not alter the placed order", () => {
    const placed = placeOrder(fx, s, [{ dish: 0, quantity: 2 }]);
    fx.database.sqlite.run("UPDATE dish SET selling_price = 99000, name = 'Renamed' WHERE dish_id = ?", [
      fx.dishes[0]?.id ?? "",
    ]);
    const history = fx.core.ordering.history(fx.database.db, s.sessionId);
    expect(history.items[0]?.unitPrice).toBe(65000);
    expect(history.items[0]?.dishName).toBe("Phở Bò (Beef Pho)");
    expect(history.subtotal).toBe(130000);
    expect(placed.items[0]?.unitPrice).toBe(65000);
  });

  test("BR5.3 the subtotal leaves out Cancelled items and lists Served items last", () => {
    const placed = placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }, { dish: 4, quantity: 2 }]);
    // Items of one order share a millisecond, so find them by dish rather than by position.
    const a = placed.items.find((i) => i.dishName === "Phở Bò (Beef Pho)");
    const b = placed.items.find((i) => i.dishName === "Bún Chả (Grilled Pork Noodles)");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.cancelItem(tx, s.guest, a?.orderItemId ?? "", {
        expectedStatus: "New",
        version: a?.version ?? 0,
      }),
    );
    fx.database.sqlite.run("UPDATE item_progress SET status = 'Served' WHERE order_item_id = ?", [
      b?.orderItemId ?? "",
    ]);
    const history = fx.core.ordering.history(fx.database.db, s.sessionId);
    expect(history.subtotal).toBe(60000 + 2 * 30000); // Phở (cancelled, 65000) not counted
    expect(history.items.at(-1)?.status).toBe("Served");
    expect(subtotal(history.items)).toBe(history.subtotal);
  });

  test("BR5.1 sending an empty cart is refused and creates no order", () => {
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.sharedCart.submit(
            tx,
            s.guest,
            s.sessionId,
            crypto.randomUUID(),
            fx.core.sharedCart.getCart(tx.db, s.sessionId).version,
          ),
        ),
      "VALIDATION_FAILED",
    );
    expect(orders()).toHaveLength(0);
  });

  test("BR5.4 a dish that stopped being sold gives DISH_UNAVAILABLE and the cart keeps its lines", () => {
    expect(() => {
      fx.database.writeTx((tx) => {
        fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, { dishId: fx.dishes[0]?.id ?? "", quantity: 1 });
      });
    }).not.toThrow();
    fx.database.sqlite.run("UPDATE dish SET sold_out = 1 WHERE dish_id = ?", [fx.dishes[0]?.id ?? ""]);
    const error = expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.sharedCart.submit(
            tx,
            s.guest,
            s.sessionId,
            crypto.randomUUID(),
            fx.core.sharedCart.getCart(tx.db, s.sessionId).version,
          ),
        ),
      "DISH_UNAVAILABLE",
    );
    expect(error.details).toEqual({ dishIds: [fx.dishes[0]?.id] });
    expect(orders()).toHaveLength(0);
    expect(cart().lines).toHaveLength(1);
  });

  test("BR8.5 a closed session refuses the order", () => {
    fx.database.writeTx((tx) => {
      fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, { dishId: fx.dishes[0]?.id ?? "", quantity: 1 });
    });
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.sharedCart.submit(
            tx,
            s.guest,
            s.sessionId,
            crypto.randomUUID(),
            fx.core.sharedCart.getCart(tx.db, s.sessionId).version,
          ),
        ),
      "SESSION_CLOSED",
    );
    expect(orders()).toHaveLength(0);
  });

  test("NFR4.2 the same idempotency key creates the order once (second guard on Order.idempotencyKey)", () => {
    const key = crypto.randomUUID();
    const first = placeOrder(fx, s, [{ dish: 0 }], key);
    const again = fx.database.writeTx((tx) => fx.core.sharedCart.submit(tx, s.guest, s.sessionId, key, 0));
    expect(again.created).toBe(false);
    expect(again.orderId).toBe(first.orderId);
    expect(orders()).toHaveLength(1);
    expect(
      fx.database.db
        .select()
        .from(schema.itemProgress)
        .where(eq(schema.itemProgress.sessionId, s.sessionId))
        .all(),
    ).toHaveLength(1);
  });
});
