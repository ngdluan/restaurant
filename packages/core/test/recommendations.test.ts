import { beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { CACHE_TTL_MS, MIN_SUPPORT } from "../src/recommendations/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { expectDomainError, type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

const DAY = 24 * 60 * 60 * 1000;
let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const id = (dish: number) => fx.dishes[dish]?.id ?? "";
const db = () => fx.database.db;
const mostOrdered = () => fx.core.recommendations.mostOrdered(db());
const together = (sessionId = s.sessionId) => fx.core.recommendations.together(db(), sessionId);
const setDish = (dish: number, patch: Partial<typeof schema.dish.$inferInsert>) =>
  db()
    .update(schema.dish)
    .set(patch)
    .where(eq(schema.dish.dishId, id(dish)))
    .run();
/** Alphabetical order of the fixture dishes by their name key (the tie-break of BR27.2 / BR28.2). */
const alphabetical = (...dishes: number[]) => {
  const keys = new Map(
    db()
      .select({ dishId: schema.dish.dishId, nameKey: schema.dish.nameKey })
      .from(schema.dish)
      .all()
      .map((r) => [r.dishId, r.nameKey]),
  );
  return dishes.map(id).sort((a, b) => (keys.get(a) ?? "").localeCompare(keys.get(b) ?? ""));
};
const addToCart = (...dishes: number[]) =>
  fx.database.writeTx((tx) => {
    for (const d of dishes)
      fx.core.sharedCart.addLine(tx, s.guest, s.sessionId, { dishId: id(d), quantity: 1 });
  });
/** Orders for a second session so the cart of `s` stays under the test's control. */
const history = (...orders: number[][]) => {
  const other = openWithGuest(fx, 1);
  for (const dishes of orders)
    placeOrder(
      fx,
      other,
      dishes.map((dish) => ({ dish })),
    );
};

describe("U7 Most Ordered (BR27)", () => {
  test("BR27.1 ranks by total quantity, best first", () => {
    placeOrder(fx, s, [{ dish: 0, quantity: 2 }, { dish: 1, quantity: 5 }, { dish: 2 }]);
    expect(mostOrdered()).toEqual([id(1), id(0), id(2)]);
  });

  test("BR27.2 keeps at most 5 dishes and breaks a tie alphabetically", () => {
    placeOrder(
      fx,
      s,
      fx.dishes.map((_, dish) => ({ dish })),
    );
    const top = mostOrdered();
    expect(top).toHaveLength(5);
    expect(top).toEqual(alphabetical(0, 1, 2, 3, 4, 5).slice(0, 5));
  });

  test("BR27.3 no order in the window gives an empty list", () => {
    expect(mostOrdered()).toEqual([]);
    fx.clock.advance(-45 * DAY);
    placeOrder(fx, s, [{ dish: 0 }]);
    fx.clock.advance(45 * DAY);
    expect(mostOrdered()).toEqual([]);
  });

  test("BR27.2 a Hidden or archived dish drops out and the next one moves up; a Sold out dish keeps its rank", () => {
    placeOrder(fx, s, [
      { dish: 0, quantity: 4 },
      { dish: 1, quantity: 3 },
      { dish: 2, quantity: 2 },
    ]);
    setDish(1, { soldOut: true });
    expect(mostOrdered()).toEqual([id(0), id(1), id(2)]);
    fx.clock.advance(CACHE_TTL_MS);
    setDish(0, { hidden: true });
    setDish(2, { archived: true, nameKey: "archived-2" });
    expect(mostOrdered()).toEqual([id(1)]);
  });

  test("BR27.5 the answer is kept for 60 s and recomputed afterwards; the cached flag tells which", () => {
    placeOrder(fx, s, [{ dish: 0 }]);
    expect(fx.core.recommendations.mostOrderedWithSource(db())).toEqual({ dishIds: [id(0)], cached: false });
    placeOrder(fx, s, [{ dish: 1, quantity: 9 }]);
    fx.clock.advance(CACHE_TTL_MS - 1);
    expect(fx.core.recommendations.mostOrderedWithSource(db())).toEqual({ dishIds: [id(0)], cached: true });
    fx.clock.advance(1);
    expect(fx.core.recommendations.mostOrderedWithSource(db())).toEqual({
      dishIds: [id(1), id(0)],
      cached: false,
    });
  });

  test("BR27.4 a dish whose last order leaves the 30-day window loses its place on the next calculation", () => {
    placeOrder(fx, s, [{ dish: 0 }]);
    expect(mostOrdered()).toEqual([id(0)]);
    fx.clock.advance(31 * DAY);
    expect(mostOrdered()).toEqual([]);
  });
});

describe("U7 Often ordered together (BR28)", () => {
  test("BR28.3 a dish that shared at least MIN_SUPPORT orders with the cart is suggested from history", () => {
    expect(MIN_SUPPORT).toBe(2);
    history([0, 2], [0, 2], [0, 3]);
    addToCart(0);
    expect(together()).toEqual({ dishIds: [id(2)], source: "history" });
  });

  test("BR28.3 below MIN_SUPPORT it falls back to Best Pick (source bestPick), not to the weak pair", () => {
    history([0, 2]);
    setDish(4, { bestPick: true });
    addToCart(0);
    expect(together()).toEqual({ dishIds: [id(4)], source: "bestPick" });
  });

  test("BR28.2 keeps three, highest score first, ties alphabetical; the cart's own dishes are never suggested", () => {
    history([0, 1, 2], [0, 1, 2], [0, 1, 2], [0, 3], [0, 3], [0, 4], [0, 4], [0, 5], [0, 5]);
    addToCart(0, 1);
    const result = together();
    expect(result.source).toBe("history");
    expect(result.dishIds).toHaveLength(3);
    expect(result.dishIds[0]).toBe(id(2));
    expect(result.dishIds.slice(1)).toEqual(alphabetical(3, 4, 5).slice(0, 2));
    expect(result.dishIds).not.toContain(id(0));
    expect(result.dishIds).not.toContain(id(1));
  });

  test("BR28.1 a Sold out or Hidden dish is not suggested even when it sold well together", () => {
    history([0, 2], [0, 2], [0, 3], [0, 3]);
    setDish(2, { soldOut: true });
    setDish(3, { hidden: true });
    addToCart(0);
    expect(together().dishIds).not.toContain(id(2));
    expect(together().dishIds).not.toContain(id(3));
  });

  test("BR28.2 a Cancelled item in a past order does not make a pair", () => {
    const other = openWithGuest(fx, 1);
    const a = placeOrder(fx, other, [{ dish: 0 }, { dish: 2 }]);
    placeOrder(fx, other, [{ dish: 0 }, { dish: 2 }]);
    db()
      .update(schema.itemProgress)
      .set({ status: "Cancelled" })
      .where(
        eq(
          schema.itemProgress.orderItemId,
          a.items.find((i) => i.dishName === fx.dishes[2]?.name)?.orderItemId ?? "",
        ),
      )
      .run();
    addToCart(0);
    expect(together().source).toBe("bestPick");
  });

  test("BR28.4 an empty cart gets Best Pick; with no Best Pick at all the list is empty", () => {
    setDish(1, { bestPick: true });
    expect(together()).toEqual({ dishIds: [id(1)], source: "bestPick" });
    setDish(1, { bestPick: false });
    expect(together()).toEqual({ dishIds: [], source: "bestPick" });
  });

  test("BR28.3 a cart dish that was never ordered finds no pair and falls back to Best Pick", () => {
    history([1, 2], [1, 2]);
    setDish(3, { bestPick: true });
    addToCart(5);
    expect(together()).toEqual({ dishIds: [id(3)], source: "bestPick" });
  });

  test("BR28.5 an unknown session is NOT_FOUND and a closed one answers an empty Best Pick result", () => {
    expectDomainError(() => together("no-such-session"), "NOT_FOUND");
    history([0, 2], [0, 2]);
    addToCart(0);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expect(together()).toEqual({ dishIds: [], source: "bestPick" });
  });

  test("BR28.2 an order older than 30 days does not count towards the pair", () => {
    fx.clock.advance(-40 * DAY);
    history([0, 2], [0, 2]);
    fx.clock.advance(40 * DAY);
    addToCart(0);
    expect(together().source).toBe("bestPick");
  });
});
