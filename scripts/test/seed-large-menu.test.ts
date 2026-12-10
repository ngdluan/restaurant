import { afterEach, describe, expect, test } from "bun:test";
import { nameKey, openDatabase, schema } from "@app/db";
import { runSeed } from "../../packages/core/src/demo-setup/seed.ts";
import {
  assertDemoDatabase,
  categoryName,
  dishName,
  ingredientName,
  LargeSeedError,
  seedLargeMenu,
} from "../seed-large-menu.ts";

const open: ReturnType<typeof openDatabase>[] = [];
function memory() {
  const database = openDatabase(":memory:", { migrate: true });
  open.push(database);
  return database;
}
afterEach(() => {
  for (const d of open.splice(0)) d.close();
});

describe("seed-large-menu (NFR8.7, NFR8.8)", () => {
  test("NFR8.8 loads 15 categories, 60 ingredients and 200 dishes; every name is different by nameKey", () => {
    const database = memory();
    expect(seedLargeMenu(database)).toEqual({
      categoriesCreated: 15,
      ingredientsCreated: 60,
      dishesCreated: 200,
    });
    const dishes = database.db.select().from(schema.dish).all();
    const categories = database.db.select().from(schema.category).all();
    const ingredients = database.db.select().from(schema.ingredient).all();
    expect([dishes.length, categories.length, ingredients.length]).toEqual([200, 15, 60]);
    for (const rows of [dishes, categories, ingredients])
      expect(new Set(rows.map((r) => r.nameKey)).size).toBe(rows.length);
    expect(new Set(categories.map((c) => c.sortOrder)).size).toBe(15);
    // The stored key is the shared nameKey of the stored name, so the unique indexes mean what they say.
    expect(dishes.every((d) => d.nameKey === nameKey(d.name))).toBe(true);
  });

  test("NFR8.7 a dish uses at most 30 ingredients, all of which exist, and the maximum is reached", () => {
    const database = memory();
    seedLargeMenu(database);
    const known = new Set(
      database.db
        .select()
        .from(schema.ingredient)
        .all()
        .map((i) => i.ingredientId),
    );
    const sizes = database.db
      .select()
      .from(schema.dish)
      .all()
      .map((d) => {
        expect(d.ingredientIds.every((id) => known.has(id))).toBe(true);
        expect(new Set(d.ingredientIds).size).toBe(d.ingredientIds.length);
        return d.ingredientIds.length;
      });
    expect(Math.max(...sizes)).toBe(30);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1);
  });

  test("the discount of a seeded dish is the computed one, and every dish has a category that exists", () => {
    const database = memory();
    seedLargeMenu(database);
    const dishes = database.db.select().from(schema.dish).all();
    const discounted = dishes.filter((d) => d.originalPrice !== null);
    expect(discounted.length).toBe(40);
    expect(discounted.every((d) => (d.discountPct ?? 0) >= 1)).toBe(true);
    const categoryIds = new Set(
      database.db
        .select()
        .from(schema.category)
        .all()
        .map((c) => c.categoryId),
    );
    expect(dishes.every((d) => categoryIds.has(d.categoryId))).toBe(true);
  });

  test("running it twice creates nothing new", () => {
    const database = memory();
    seedLargeMenu(database);
    expect(seedLargeMenu(database)).toEqual({
      categoriesCreated: 0,
      ingredientsCreated: 0,
      dishesCreated: 0,
    });
    expect(database.db.select().from(schema.dish).all()).toHaveLength(200);
  });

  test("the generated names are different for different indexes and follow the key rule", () => {
    expect(new Set(Array.from({ length: 200 }, (_, i) => nameKey(dishName(i)))).size).toBe(200);
    expect(categoryName(0)).not.toBe(categoryName(1));
    expect(ingredientName(59)).toContain("060");
  });

  test("it refuses a database that is not the demo one: empty, or with an account the demo seed did not make", async () => {
    const empty = memory();
    expect(() => assertDemoDatabase(empty)).toThrow(LargeSeedError);

    const demo = memory();
    await runSeed(demo, "a-throwaway-password");
    expect(() => assertDemoDatabase(demo)).not.toThrow();

    demo.writeTx(({ db }) =>
      db
        .insert(schema.staffAccount)
        .values({
          staffAccountId: "REAL1",
          username: "someone.else",
          displayName: "Someone Else",
          passwordHash: "x",
          role: "Waiter",
          isOwner: false,
          createdAt: "2026-12-09T00:00:00.000Z",
        })
        .run(),
    );
    expect(() => assertDemoDatabase(demo)).toThrow("not the demo database");
  });
});
