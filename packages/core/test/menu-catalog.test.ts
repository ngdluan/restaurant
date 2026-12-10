import { beforeEach, describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import { nameKey, schema } from "@app/db";
import { eq } from "drizzle-orm";
import { getDishes, getSellable, listOnSale } from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});

const update = (dishId: string, set: Partial<typeof schema.dish.$inferInsert>) =>
  fx.database.writeTx(({ db }) =>
    db.update(schema.dish).set(set).where(eq(schema.dish.dishId, dishId)).run(),
  );

describe("U1 MenuCatalog", () => {
  test("BR4.1 lists every on-sale dish with its integer price, and the categories", () => {
    const menu = listOnSale(fx.database.db);
    expect(menu.categories.map((c) => c.name)).toEqual(["Noodles", "Rice", "Sides", "Drinks"]);
    expect(menu.dishes).toHaveLength(6);
    const pho = menu.dishes.find((d) => d.name === "Phở Bò (Beef Pho)");
    expect(pho?.sellingPrice).toBe(65000);
    expect(Number.isInteger(pho?.sellingPrice)).toBe(true);
    expect(pho?.soldOut).toBe(false);
  });

  test("BR4.1 hidden and archived dishes are not listed", () => {
    const [first, second] = fx.dishes;
    update(first?.id ?? "", { hidden: true });
    update(second?.id ?? "", { archived: true });
    const names = listOnSale(fx.database.db).dishes.map((d) => d.dishId);
    expect(names).not.toContain(first?.id ?? "");
    expect(names).not.toContain(second?.id ?? "");
    expect(names).toHaveLength(4);
  });

  test("BR4.1 dishes of an archived category disappear with it, and the category itself is not listed", () => {
    const rice = fx.categories[1];
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.category)
        .set({ archived: true })
        .where(eq(schema.category.categoryId, rice?.id ?? ""))
        .run(),
    );
    const menu = listOnSale(fx.database.db);
    expect(menu.categories.map((c) => c.name)).not.toContain("Rice");
    expect(menu.dishes.map((d) => d.name)).not.toContain("Cơm Tấm (Broken Rice)");
  });

  test("BR4.1 dishes are sorted by category order, then by name", () => {
    const menu = listOnSale(fx.database.db);
    const catIndex = new Map(menu.categories.map((c, i) => [c.categoryId, i]));
    const keys = menu.dishes.map((d) => [catIndex.get(d.categoryId) ?? -1, d.name] as const);
    const sorted = [...keys].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    expect(keys).toEqual(sorted);
    expect(menu.dishes[0]?.name).toBe("Bún Chả (Grilled Pork Noodles)"); // Noodles: Bún before Phở
  });

  test("C13 getSellable rejects sold-out, hidden and unknown dishes with DISH_UNAVAILABLE and the dish ids", () => {
    const [a, b] = fx.dishes;
    update(a?.id ?? "", { soldOut: true });
    update(b?.id ?? "", { hidden: true });
    for (const id of [a?.id ?? "", b?.id ?? "", "no-such-dish"]) {
      try {
        getSellable(fx.database.db, [id]);
        throw new Error("expected DISH_UNAVAILABLE");
      } catch (error) {
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).code).toBe("DISH_UNAVAILABLE");
        expect((error as DomainError).details).toEqual({ dishIds: [id] });
      }
    }
    // A sold-out dish is still listed (greyed out) but cannot be ordered; its name stays readable for carts.
    expect(listOnSale(fx.database.db).dishes.find((d) => d.dishId === a?.id)?.soldOut).toBe(true);
    expect(getDishes(fx.database.db, [a?.id ?? ""]).get(a?.id ?? "")?.name).toBe(a?.name ?? "");
    expect(getSellable(fx.database.db, [fx.dishes[2]?.id ?? ""]).size).toBe(1);
  });
});

describe("U3 GET /menu fields (BR18.1)", () => {
  const addIngredients = (...names: string[]) =>
    fx.database.writeTx(({ db }) => {
      names.forEach((name, i) => {
        db.insert(schema.ingredient)
          .values({ ingredientId: `ing-${name}`, name, nameKey: nameKey(name), unit: i === 0 ? "g" : null })
          .run();
      });
    });

  test("AC7.1.1 AC7.1.4 AC7.1.5 a dish carries originalPrice, discountPct, kcal, bestPick and ingredient names in order", () => {
    addIngredients("Beef", "Basil", "Lime");
    const id = fx.dishes[0]?.id ?? "";
    update(id, {
      originalPrice: 100000,
      discountPct: 15,
      sellingPrice: 85000,
      kcal: 0,
      bestPick: true,
      ingredientIds: ["ing-Lime", "ing-Beef", "ing-Basil"],
    });
    const dish = listOnSale(fx.database.db).dishes.find((d) => d.dishId === id);
    expect(dish).toMatchObject({
      sellingPrice: 85000,
      originalPrice: 100000,
      discountPct: 15,
      kcal: 0, // 0 kcal is a value, not "missing"
      bestPick: true,
      ingredients: ["Lime", "Beef", "Basil"], // the order they were attached
    });
  });

  test("AC7.1.4 AC8.1.2 a dish with nothing set reads null, 0, false and an empty list", () => {
    update(fx.dishes[1]?.id ?? "", { discountPct: null, ingredientIds: [] });
    const dish = listOnSale(fx.database.db).dishes.find((d) => d.dishId === fx.dishes[1]?.id);
    expect(dish).toMatchObject({
      originalPrice: null,
      discountPct: 0, // a NULL left by U1 reads as 0
      kcal: null,
      bestPick: false,
      ingredients: [],
    });
  });

  test("AC8.1.2 an ingredient id that points nowhere is skipped instead of breaking the menu", () => {
    addIngredients("Beef");
    update(fx.dishes[0]?.id ?? "", { ingredientIds: ["gone", "ing-Beef"] });
    expect(listOnSale(fx.database.db).dishes.find((d) => d.dishId === fx.dishes[0]?.id)?.ingredients).toEqual(
      ["Beef"],
    );
  });

  test("BR18.1 a Sold out dish is still on the menu, a Hidden one is not", () => {
    update(fx.dishes[0]?.id ?? "", { soldOut: true });
    update(fx.dishes[1]?.id ?? "", { hidden: true });
    const menu = listOnSale(fx.database.db).dishes;
    expect(menu.find((d) => d.dishId === fx.dishes[0]?.id)?.soldOut).toBe(true);
    expect(menu.map((d) => d.dishId)).not.toContain(fx.dishes[1]?.id ?? "");
  });

  test("BR18.1 a category with no on-sale dish has no tab, and the categories follow sortOrder then id", () => {
    // Drinks (4th) loses both dishes to Hidden / archived; Sides gets the same sortOrder as Rice.
    update(fx.dishes[4]?.id ?? "", { hidden: true });
    update(fx.dishes[5]?.id ?? "", { archived: true });
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.category)
        .set({ sortOrder: 2 })
        .where(eq(schema.category.categoryId, fx.categories[2]?.id ?? ""))
        .run(),
    );
    const menu = listOnSale(fx.database.db);
    expect(menu.categories.map((c) => c.name)).toEqual(["Noodles", "Rice", "Sides"]);
    const [rice, sides] = [fx.categories[1]?.id ?? "", fx.categories[2]?.id ?? ""];
    expect(menu.categories.map((c) => c.categoryId).slice(1)).toEqual([rice, sides].sort());
  });
});
