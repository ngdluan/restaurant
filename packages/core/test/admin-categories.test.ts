import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { type Actor, DomainError } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  createCategory,
  deleteCategory,
  listAdminCategories,
  patchCategory,
} from "../src/menu-catalog/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});
afterEach(() => fx.database.close());

const manager = () => fx.actors.manager;
const create = (name: string, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => createCategory(tx, actor, { name }));
const patch = (id: string, body: { name?: string; move?: "up" | "down" }, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => patchCategory(tx, actor, id, body));
const remove = (id: string, actor: Actor = manager()) =>
  fx.database.writeTx((tx) => deleteCategory(tx, actor, id));
const names = () => listAdminCategories(fx.database.db).map((c) => c.name);
const failure = (fn: () => unknown): DomainError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error("expected a DomainError");
};

describe("U3 categories: create and list (BR16.1, BR16.2)", () => {
  test("AC1.4.5 a new category goes last, trimmed, and the list shows each dish count", () => {
    const { category, info } = create("  Desserts  ");
    expect(category).toMatchObject({ name: "Desserts", sortOrder: 5, dishCount: 0 });
    expect(info).toEqual({ action: "category.create", targetId: category.categoryId });
    expect(names()).toEqual(["Noodles", "Rice", "Sides", "Drinks", "Desserts"]);
    const counts = Object.fromEntries(listAdminCategories(fx.database.db).map((c) => [c.name, c.dishCount]));
    expect(counts).toEqual({ Noodles: 2, Rice: 1, Sides: 1, Drinks: 2, Desserts: 0 });
  });

  test("BR16.2 the first category starts at 1, and archived ones still count for the maximum", () => {
    const empty = fx.database.writeTx(({ db }) => {
      db.delete(schema.dish).run();
      db.delete(schema.category).run();
    });
    expect(empty).toBeUndefined();
    expect(create("First").category.sortOrder).toBe(1);
    const second = create("Second").category;
    remove(second.categoryId);
    expect(create("Third").category.sortOrder).toBe(3); // 2 was held by the archived one
  });

  test("BR16.1 a name that is empty, only spaces or longer than 60 gets a field error", () => {
    for (const bad of ["", "   ", "x".repeat(61)]) {
      const error = failure(() => create(bad));
      expect(error.code).toBe("VALIDATION_FAILED");
      expect(error.details).toEqual({ fields: { name: "Enter 1-60 characters" } });
    }
    expect(create("x".repeat(60)).category.name).toHaveLength(60);
  });

  test("BR16.1 the same name in another case or with edge spaces is NAME_TAKEN on the name field", () => {
    for (const clash of ["noodles", "  NOODLES ", "NoOdLeS"]) {
      const error = failure(() => create(clash));
      expect(error.code).toBe("NAME_TAKEN");
      expect(error.status).toBe(409);
      expect(error.message).toBe("This category name is taken.");
      expect(error.details).toEqual({ fields: { name: "This category name is taken." } });
    }
    expect(names()).toHaveLength(4);
  });

  test("BR16.1 the name is compared after Unicode normalisation: composed and decomposed accents are one name", () => {
    create("Café"); // é, one code point
    expect(failure(() => create("Café")).code).toBe("NAME_TAKEN"); // e + combining acute
  });
});

describe("U3 categories: rename (BR16.1)", () => {
  test("AC1.4.5 renaming changes the name and logs the field name only", () => {
    const id = fx.categories[0]?.id ?? "";
    const { categories, info } = patch(id, { name: "Soups" });
    expect(categories.map((c) => c.name)).toContain("Soups");
    expect(info).toEqual({ action: "category.update", targetId: id, fields: ["name"] });
  });

  test("BR16.1 changing only the case of the own name is allowed, a taken name is not, and a no-op logs nothing", () => {
    const id = fx.categories[0]?.id ?? "";
    expect(patch(id, { name: "NOODLES" }).info?.action).toBe("category.update");
    expect(patch(id, { name: "NOODLES" }).info).toBeNull(); // same again: nothing changed
    expect(failure(() => patch(id, { name: " rice " })).code).toBe("NAME_TAKEN");
    expect(patch(id, {}).info).toBeNull();
  });

  test("BR16.1 an archived category cannot be edited and its name is free for a new one", () => {
    const gone = create("Seasonal").category;
    remove(gone.categoryId);
    expect(failure(() => patch(gone.categoryId, { name: "Other" })).code).toBe("NOT_FOUND");
    expect(failure(() => patch("missing", { name: "Other" })).code).toBe("NOT_FOUND");
    expect(create("seasonal").category.name).toBe("seasonal");
  });
});

describe("U3 categories: move (BR16.3)", () => {
  test("AC1.4.4 moving down swaps with the neighbour and renumbers 1..n", () => {
    const [noodles] = fx.categories;
    const { categories, info } = patch(noodles?.id ?? "", { move: "down" });
    expect(categories.map((c) => c.name)).toEqual(["Rice", "Noodles", "Sides", "Drinks"]);
    expect(categories.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4]);
    expect(info).toEqual({ action: "category.move", targetId: noodles?.id ?? "", after: "down" });
    expect(patch(noodles?.id ?? "", { move: "up" }).categories.map((c) => c.name)).toEqual([
      "Noodles",
      "Rice",
      "Sides",
      "Drinks",
    ]);
  });

  test("BR16.3 at the top (up) or the bottom (down) nothing changes, the list comes back and nothing is logged", () => {
    const before = listAdminCategories(fx.database.db);
    const top = patch(fx.categories[0]?.id ?? "", { move: "up" });
    const bottom = patch(fx.categories[3]?.id ?? "", { move: "down" });
    expect(top.categories).toEqual(before);
    expect(bottom.categories).toEqual(before);
    expect(top.info).toBeNull();
    expect(bottom.info).toBeNull();
  });

  test("BR16.3 two categories with the same sortOrder still swap, and the numbers become distinct", () => {
    fx.database.writeTx(({ db }) => db.update(schema.category).set({ sortOrder: 7 }).run()); // all equal
    const order = listAdminCategories(fx.database.db).map((c) => c.categoryId);
    const second = order[1] ?? "";
    const { categories } = patch(second, { move: "up" });
    expect(categories.map((c) => c.categoryId)).toEqual([order[1], order[0], order[2], order[3]] as string[]);
    expect(categories.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4]);
  });

  test("BR16.3 the order is what the customer tabs use", () => {
    patch(fx.categories[3]?.id ?? "", { move: "up" });
    patch(fx.categories[3]?.id ?? "", { move: "up" });
    patch(fx.categories[3]?.id ?? "", { move: "up" });
    expect(names()).toEqual(["Drinks", "Noodles", "Rice", "Sides"]);
  });

  test("BR16.3 renaming and moving in one request logs one update line naming both", () => {
    const id = fx.categories[1]?.id ?? "";
    const { info } = patch(id, { name: "Rice dishes", move: "up" });
    expect(info).toEqual({ action: "category.update", targetId: id, fields: ["name", "move"] });
    expect(names()[0]).toBe("Rice dishes");
  });
});

describe("U3 categories: delete (BR16.4)", () => {
  test("AC1.4.5 a category with dishes is refused with the count and stays", () => {
    const drinks = fx.categories[3]?.id ?? "";
    const error = failure(() => remove(drinks));
    expect(error.code).toBe("CONFLICT_IN_USE");
    expect(error.details).toEqual({ count: 2 });
    expect(error.message).toBe("2 dishes");
    expect(names()).toContain("Drinks");
    const rice = fx.categories[1]?.id ?? "";
    expect(failure(() => remove(rice)).message).toBe("1 dish");
  });

  test("BR16.4 hidden and sold-out dishes count too", () => {
    const rice = fx.categories[1]?.id ?? "";
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.dish)
        .set({ hidden: true, soldOut: true })
        .where(eq(schema.dish.categoryId, rice))
        .run(),
    );
    expect(failure(() => remove(rice)).details).toEqual({ count: 1 });
  });

  test("BR16.4 an empty category is archived, disappears from the list, and its name can be used again", () => {
    const fresh = create("Specials").category;
    const { result, info } = remove(fresh.categoryId);
    expect(result).toBe("archived");
    expect(info).toEqual({ action: "category.delete", targetId: fresh.categoryId });
    expect(names()).not.toContain("Specials");
    expect(create("Specials").category.name).toBe("Specials");
    const row = fx.database.db
      .select()
      .from(schema.category)
      .where(eq(schema.category.categoryId, fresh.categoryId))
      .get();
    expect(row?.archived).toBe(true); // the row stays so archived dishes keep their foreign key
  });

  test("BR16.4 a category that only has archived dishes can be deleted", () => {
    const sides = fx.categories[2]?.id ?? "";
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.categoryId, sides)).run(),
    );
    expect(remove(sides).result).toBe("archived");
    expect(names()).not.toContain("Sides");
  });

  test("BR16.4 an archived or unknown category gives NOT_FOUND", () => {
    const fresh = create("Temp").category;
    remove(fresh.categoryId);
    expect(failure(() => remove(fresh.categoryId)).code).toBe("NOT_FOUND");
    expect(failure(() => remove("missing")).code).toBe("NOT_FOUND");
  });
});

describe("U3 categories: who may write (BR15.9)", () => {
  test("SuperAdmin and Manager may; Waiter, Kitchen, a guest device and the system actor may not", () => {
    expect(create("By owner", fx.actors.owner).category.name).toBe("By owner");
    const device: Actor = { kind: "device", id: "g1", role: "Guest", sessionId: "s1" };
    const system: Actor = { kind: "system", id: "sys", role: "SuperAdmin", displayName: "System" };
    for (const actor of [fx.actors.waiter, fx.actors.kitchen, device, system]) {
      expect(failure(() => create("Nope", actor)).code).toBe("FORBIDDEN");
      expect(failure(() => patch(fx.categories[0]?.id ?? "", { move: "down" }, actor)).code).toBe(
        "FORBIDDEN",
      );
      expect(failure(() => remove(fx.categories[0]?.id ?? "", actor)).code).toBe("FORBIDDEN");
    }
    expect(names()).not.toContain("Nope");
  });
});
