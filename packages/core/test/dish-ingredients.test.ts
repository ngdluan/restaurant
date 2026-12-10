import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  createDish,
  createIngredient,
  deleteIngredient,
  listAdminDishes,
  patchDish,
} from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

const manager = () => fx.actors.manager;
const ingredient = (name: string, unit = "g") =>
  fx.database.writeTx((tx) => createIngredient(tx, manager(), { name, unit })).ingredient.ingredientId;
const base = { name: "Bún Bò", categoryId: "", sellingPrice: 50000 };
const create = (extra: Record<string, unknown>) =>
  fx.database.writeTx((tx) =>
    createDish(tx, manager(), { ...base, categoryId: fx.categories[0]?.id ?? "", ...extra } as never),
  );
const fieldsOf = (fn: () => unknown) =>
  (expectDomainError(fn, "VALIDATION_FAILED").details as { fields: Record<string, string> }).fields;

describe("dish ingredients with quantities (FR4.2, FR4.3)", () => {
  test("FR4.3 create stores the quantities and keeps ingredient_ids as an ordered derived copy", () => {
    const beef = ingredient("Beef");
    const noodle = ingredient("Noodles");
    const { dish } = create({
      ingredients: [
        { ingredientId: noodle, quantity: 150 },
        { ingredientId: beef, quantity: 2.5 },
      ],
    });
    expect(dish.ingredientIds).toEqual([noodle, beef]);
    expect(dish.ingredients).toEqual([
      { ingredientId: noodle, quantity: 150 },
      { ingredientId: beef, quantity: 2.5 },
    ]);
    const rows = fx.database.db
      .select()
      .from(schema.dishIngredient)
      .where(eq(schema.dishIngredient.dishId, dish.dishId))
      .all();
    expect(rows).toHaveLength(2);
    expect(listAdminDishes(fx.database.db).find((d) => d.dishId === dish.dishId)?.ingredients).toHaveLength(
      2,
    );
  });

  test("FR4.2 a quantity that is 0, negative or not a number is refused on the ingredients field", () => {
    const beef = ingredient("Beef");
    for (const quantity of [0, -1, Number.NaN]) {
      const fields = fieldsOf(() => create({ ingredients: [{ ingredientId: beef, quantity }] }));
      expect(fields.ingredients).toMatch(/greater than 0/);
    }
  });

  test("FR4.2 duplicates and unknown ingredients are refused", () => {
    const beef = ingredient("Beef");
    expect(
      fieldsOf(() =>
        create({
          ingredients: [
            { ingredientId: beef, quantity: 1 },
            { ingredientId: beef, quantity: 2 },
          ],
        }),
      ).ingredients,
    ).toMatch(/only once/);
    expect(
      fieldsOf(() => create({ ingredients: [{ ingredientId: "nope", quantity: 1 }] })).ingredients,
    ).toMatch(/no longer exists/);
  });

  test("FR4.3 patch replaces the quantities; the old ingredientIds input keeps a stored quantity and starts new ones at 1", () => {
    const beef = ingredient("Beef");
    const rice = ingredient("Rice");
    const { dish } = create({ ingredients: [{ ingredientId: beef, quantity: 7 }] });
    const patched = fx.database.writeTx((tx) =>
      patchDish(tx, manager(), dish.dishId, { ingredientIds: [beef, rice] } as never),
    );
    expect(patched.dish.ingredients).toEqual([
      { ingredientId: beef, quantity: 7 },
      { ingredientId: rice, quantity: 1 },
    ]);
    expect(patched.info?.fields).toContain("ingredientIds");
    const again = fx.database.writeTx((tx) =>
      patchDish(tx, manager(), dish.dishId, {
        ingredients: [
          { ingredientId: beef, quantity: 7 },
          { ingredientId: rice, quantity: 1 },
        ],
      } as never),
    );
    expect(again.info).toBeNull(); // nothing changed, nothing logged
  });

  test("FR4.3 an ingredient still used by a dish is refused; once free, its quantity rows go with it", () => {
    const beef = ingredient("Beef");
    const { dish } = create({ ingredients: [{ ingredientId: beef, quantity: 3 }] });
    expectDomainError(
      () => fx.database.writeTx((tx) => deleteIngredient(tx, manager(), beef)),
      "CONFLICT_IN_USE",
    );
    fx.database.writeTx((tx) => patchDish(tx, manager(), dish.dishId, { ingredients: [] } as never));
    fx.database.writeTx((tx) => deleteIngredient(tx, manager(), beef));
    expect(fx.database.db.select().from(schema.dishIngredient).all()).toEqual([]);
  });
});
