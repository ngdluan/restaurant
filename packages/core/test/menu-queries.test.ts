import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { nameKey, schema } from "@app/db";
import { listOnSale } from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

/** Counts the statements the database prepares while `fn` runs (Drizzle's bun-sqlite driver goes through prepare). */
function countStatements<T>(fn: () => T): { result: T; statements: number } {
  const sqlite = fx.database.sqlite;
  const original = sqlite.prepare.bind(sqlite);
  let statements = 0;
  sqlite.prepare = ((...args: Parameters<typeof original>) => {
    statements++;
    return original(...args);
  }) as typeof sqlite.prepare;
  try {
    return { result: fn(), statements };
  } finally {
    sqlite.prepare = original as typeof sqlite.prepare;
  }
}

/** 15 categories, 60 ingredients, 200 dishes with 30 ingredients each: the largest menu of NFR2.10. */
function seedLargeMenu(): void {
  fx.database.writeTx(({ db }) => {
    for (let c = 0; c < 15; c++) {
      db.insert(schema.category)
        .values({
          categoryId: `lc${c}`,
          name: `Large category ${c}`,
          nameKey: nameKey(`Large category ${c}`),
          sortOrder: 100 + c,
        })
        .run();
    }
    const ingredientIds: string[] = [];
    for (let i = 0; i < 60; i++) {
      ingredientIds.push(`li${i}`);
      db.insert(schema.ingredient)
        .values({ ingredientId: `li${i}`, name: `Large ing ${i}`, nameKey: nameKey(`Large ing ${i}`) })
        .run();
    }
    for (let d = 0; d < 200; d++) {
      db.insert(schema.dish)
        .values({
          dishId: `ld${d}`,
          categoryId: `lc${d % 15}`,
          name: `Large dish ${d}`,
          nameKey: nameKey(`Large dish ${d}`),
          sellingPrice: 10000 + d,
          discountPct: 0,
          ingredientIds: ingredientIds.slice(d % 30, (d % 30) + 30),
        })
        .run();
    }
  });
}

describe("U3 listOnSale statement count (NFR2.10)", () => {
  test("a small menu takes exactly three statements", () => {
    const { result, statements } = countStatements(() => listOnSale(fx.database.db));
    expect(statements).toBe(3);
    expect(result.dishes).toHaveLength(6);
  });

  test("200 dishes with 30 ingredients each still take exactly three statements", () => {
    seedLargeMenu();
    const { result, statements } = countStatements(() => listOnSale(fx.database.db));
    expect(statements).toBe(3);
    expect(result.dishes).toHaveLength(206);
    const large = result.dishes.find((d) => d.dishId === "ld7");
    expect(large?.ingredients).toHaveLength(30);
    expect(large?.ingredients[0]).toBe("Large ing 7");
  });

  test("the counter really counts: three reads made by hand count 3 and one read counts 1", () => {
    const one = countStatements(() => fx.database.db.select().from(schema.category).all());
    expect(one.statements).toBe(1);
    const three = countStatements(() => {
      fx.database.db.select().from(schema.category).all();
      fx.database.db.select().from(schema.dish).all();
      fx.database.db.select().from(schema.ingredient).all();
    });
    expect(three.statements).toBe(3);
  });

  test("an empty menu still takes three statements and returns no tabs", () => {
    fx.database.writeTx(({ db }) => {
      db.update(schema.dish).set({ hidden: true }).run();
    });
    const { result, statements } = countStatements(() => listOnSale(fx.database.db));
    expect(statements).toBe(3);
    expect(result).toEqual({ categories: [], dishes: [] });
  });
});
