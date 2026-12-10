import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { type Actor, DomainError } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  createIngredient,
  deleteIngredient,
  listAdminIngredients,
  patchIngredient,
} from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

const manager = () => fx.actors.manager;
const create = (name: string, unit?: string | null, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => createIngredient(tx, actor, { name, ...(unit !== undefined ? { unit } : {}) }));
const patch = (id: string, body: { name?: string; unit?: string | null }, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => patchIngredient(tx, actor, id, body));
const remove = (id: string, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => deleteIngredient(tx, actor, id));
const failure = (fn: () => unknown): DomainError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error("expected a DomainError");
};
const attach = (dishIndex: number, ids: string[], archived = false) =>
  fx.database.writeTx(({ db }) =>
    db
      .update(schema.dish)
      .set({ ingredientIds: ids, archived })
      .where(eq(schema.dish.dishId, fx.dishes[dishIndex]?.id ?? ""))
      .run(),
  );
const ingredientIdsOf = (dishIndex: number) =>
  fx.database.db
    .select({ ids: schema.dish.ingredientIds })
    .from(schema.dish)
    .where(eq(schema.dish.dishId, fx.dishes[dishIndex]?.id ?? ""))
    .get()?.ids;

describe("U3 ingredients: create, edit, list (BR17.1)", () => {
  test("AC8.1.1 an ingredient is created with a trimmed name and a unit, and listed by name with usedIn 0", () => {
    const { ingredient, info } = create("  Beef  ", " g ");
    expect(ingredient).toMatchObject({ name: "Beef", unit: "g", usedIn: 0 });
    expect(info).toEqual({ action: "ingredient.create", targetId: ingredient.ingredientId });
    create("Basil");
    expect(listAdminIngredients(fx.database.db).map((i) => [i.name, i.unit])).toEqual([
      ["Basil", null],
      ["Beef", "g"],
    ]);
  });

  test("BR17.1 an empty unit is stored as nothing; a unit over 20 characters or a name over 60 is a field error", () => {
    expect(create("Salt", "   ").ingredient.unit).toBeNull();
    const error = failure(() => create("x".repeat(61), "u".repeat(21)));
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.details).toEqual({
      fields: { name: "Enter 1-60 characters", unit: "Up to 20 characters" }, // both at once
    });
    expect(failure(() => create("   ")).details).toEqual({ fields: { name: "Enter 1-60 characters" } });
    expect(create("y".repeat(60), "u".repeat(20)).ingredient.unit).toHaveLength(20);
  });

  test("AC8.1.1 a name that differs only by case or edge spaces is NAME_TAKEN, never a second row", () => {
    create("Beef");
    for (const clash of ["beef", " BEEF ", "BeEf"]) {
      const error = failure(() => create(clash));
      expect(error.code).toBe("NAME_TAKEN");
      expect(error.message).toBe("This ingredient name is taken.");
      expect(error.details).toEqual({ fields: { name: "This ingredient name is taken." } });
    }
    expect(listAdminIngredients(fx.database.db)).toHaveLength(1);
  });

  test("AC8.1.1 renaming and changing the unit work, the same name in another case is allowed on itself, a taken name is not", () => {
    const beef = create("Beef", "g").ingredient;
    create("Pork");
    expect(patch(beef.ingredientId, { name: "BEEF" }).info).toEqual({
      action: "ingredient.update",
      targetId: beef.ingredientId,
      fields: ["name"],
    });
    expect(patch(beef.ingredientId, { unit: "kg" }).ingredient.unit).toBe("kg");
    expect(patch(beef.ingredientId, { unit: null }).ingredient.unit).toBeNull();
    expect(failure(() => patch(beef.ingredientId, { name: " pork " })).code).toBe("NAME_TAKEN");
    expect(patch(beef.ingredientId, { name: "BEEF", unit: null }).info).toBeNull(); // nothing changed
    expect(failure(() => patch("missing", { name: "x" })).code).toBe("NOT_FOUND");
  });

  test("AC8.1.2 usedIn counts dishes that are not archived, once per dish", () => {
    const beef = create("Beef").ingredient;
    attach(0, [beef.ingredientId, beef.ingredientId]); // a duplicate id inside one dish still counts once
    attach(1, [beef.ingredientId]);
    attach(2, [beef.ingredientId], true); // archived: not counted
    expect(listAdminIngredients(fx.database.db)[0]?.usedIn).toBe(2);
    expect(patch(beef.ingredientId, { unit: "g" }).ingredient.usedIn).toBe(2);
  });
});

describe("U3 ingredients: delete (BR17.2)", () => {
  test("AC8.1.3 an ingredient used by dishes is refused with the count and stays", () => {
    const beef = create("Beef").ingredient;
    attach(0, [beef.ingredientId]);
    attach(1, [beef.ingredientId]);
    const error = failure(() => remove(beef.ingredientId));
    expect(error.code).toBe("CONFLICT_IN_USE");
    expect(error.details).toEqual({ count: 2 });
    expect(error.message).toBe("Used in 2 dishes");
    expect(listAdminIngredients(fx.database.db)).toHaveLength(1);
    attach(1, []);
    expect(failure(() => remove(beef.ingredientId)).message).toBe("Used in 1 dish");
  });

  test("BR17.2 an unused ingredient is deleted for real and logged", () => {
    const salt = create("Salt").ingredient;
    const { result, info } = remove(salt.ingredientId);
    expect(result).toBe("deleted");
    expect(info).toEqual({ action: "ingredient.delete", targetId: salt.ingredientId });
    expect(listAdminIngredients(fx.database.db)).toEqual([]);
    expect(failure(() => remove(salt.ingredientId)).code).toBe("NOT_FOUND");
  });

  test("BR17.2 the id is removed from archived dishes in the same transaction, so no reference dangles", () => {
    const beef = create("Beef").ingredient;
    const lime = create("Lime").ingredient;
    attach(0, [lime.ingredientId, beef.ingredientId], true);
    remove(beef.ingredientId);
    expect(ingredientIdsOf(0)).toEqual([lime.ingredientId]);
  });

  test("BR17.2 a failure after the delete rolls back the ingredient AND the cleaned-up dish (one transaction)", () => {
    const beef = create("Beef").ingredient;
    attach(0, [beef.ingredientId], true);
    expect(() =>
      fx.database.writeTx((tx) => {
        deleteIngredient(tx, manager(), beef.ingredientId);
        throw new Error("boom after delete");
      }),
    ).toThrow("boom after delete");
    expect(listAdminIngredients(fx.database.db)).toHaveLength(1);
    expect(ingredientIdsOf(0)).toEqual([beef.ingredientId]); // the archived dish still lists it
  });
});

describe("U3 ingredients: who may write (BR15.9)", () => {
  test("SuperAdmin and Manager may; Waiter, Kitchen and a guest device may not", () => {
    expect(create("By owner", null, fx.actors.owner).ingredient.name).toBe("By owner");
    const device: Actor = { kind: "device", id: "g1", role: "Guest", sessionId: "s1" };
    const target = create("Target").ingredient.ingredientId;
    for (const actor of [fx.actors.waiter, fx.actors.kitchen, device]) {
      expect(failure(() => create("Nope", null, actor)).code).toBe("FORBIDDEN");
      expect(failure(() => patch(target, { name: "Changed" }, actor)).code).toBe("FORBIDDEN");
      expect(failure(() => remove(target, actor)).code).toBe("FORBIDDEN");
    }
    expect(listAdminIngredients(fx.database.db).map((i) => i.name)).not.toContain("Nope");
  });
});
