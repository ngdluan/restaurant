import { beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

const DAY = 24 * 60 * 60 * 1000;
let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const since = () => new Date(fx.clock.now().getTime() - 30 * DAY);
const id = (dish: number) => fx.dishes[dish]?.id ?? "";
const quantities = () =>
  Object.fromEntries(
    fx.core.ordering.orderedQuantities(fx.database.db, since()).map((r) => [r.dishId, r.quantity]),
  );
const together = (cart: number[]) =>
  Object.fromEntries(
    fx.core.ordering.coOccurrence(fx.database.db, cart.map(id), since()).map((r) => [r.dishId, r.count]),
  );
const cancelItem = (orderItemId: string) =>
  fx.database.db
    .update(schema.itemProgress)
    .set({ status: "Cancelled" })
    .where(eq(schema.itemProgress.orderItemId, orderItemId))
    .run();

describe("U7 Ordering.orderedQuantities (BR27.1)", () => {
  test("sums the quantity per dish, not the number of lines", () => {
    placeOrder(fx, s, [{ dish: 0, quantity: 3 }, { dish: 0, quantity: 2 }, { dish: 1 }]);
    expect(quantities()).toEqual({ [id(0)]: 5, [id(1)]: 1 });
  });

  test("an order older than 30 days is left out; one exactly on the edge counts", () => {
    fx.clock.advance(-31 * DAY);
    placeOrder(fx, s, [{ dish: 0, quantity: 4 }]);
    fx.clock.advance(31 * DAY - 30 * DAY); // now exactly 30 days after the first order
    placeOrder(fx, s, [{ dish: 1 }]);
    fx.clock.advance(30 * DAY);
    // now: first order is 60 days old, second is 30 days old (on the edge, kept)
    expect(quantities()).toEqual({ [id(1)]: 1 });
  });

  test("a Cancelled item is not counted; a pending cancel request still is", () => {
    const { items } = placeOrder(fx, s, [{ dish: 0, quantity: 2 }, { dish: 1 }]);
    cancelItem(items[0]?.orderItemId ?? "");
    fx.database.db
      .update(schema.itemProgress)
      .set({ cancelRequested: true })
      .where(eq(schema.itemProgress.orderItemId, items[1]?.orderItemId ?? ""))
      .run();
    expect(quantities()).toEqual({ [id(1)]: 1 });
  });

  test("orders of a closed session still count", () => {
    placeOrder(fx, s, [{ dish: 2 }]);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expect(quantities()).toEqual({ [id(2)]: 1 });
  });

  test("no orders gives an empty list", () => {
    expect(quantities()).toEqual({});
  });
});

describe("U7 Ordering.coOccurrence (BR28.2)", () => {
  test("counts distinct orders holding the dish and a cart dish; an order with two cart dishes counts once", () => {
    placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }, { dish: 2 }]);
    placeOrder(fx, s, [{ dish: 0 }, { dish: 2, quantity: 5 }]);
    placeOrder(fx, s, [{ dish: 3 }, { dish: 2 }]); // no cart dish
    expect(together([0, 1])).toEqual({ [id(2)]: 2 });
  });

  test("cart dishes are never returned and an empty cart gives nothing", () => {
    placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    expect(together([0])).toEqual({ [id(1)]: 1 });
    expect(together([])).toEqual({});
  });

  test("a Cancelled item does not count on either side", () => {
    const first = placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    cancelItem(first.items.find((i) => i.dishName === fx.dishes[1]?.name)?.orderItemId ?? "");
    expect(together([0])).toEqual({ [id(1)]: 1 });
    // the cancelled item was the target; now cancel the cart-side item of the second order instead
    const again = placeOrder(fx, s, [{ dish: 4 }, { dish: 5 }]);
    cancelItem(again.items.find((i) => i.dishName === fx.dishes[4]?.name)?.orderItemId ?? "");
    expect(together([4])).toEqual({});
  });

  test("an order older than the window is left out", () => {
    fx.clock.advance(-40 * DAY);
    placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    fx.clock.advance(40 * DAY);
    expect(together([0])).toEqual({});
  });
});
