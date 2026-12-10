import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_DISH_IMAGES } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  addDishImage,
  clearCategoryImage,
  clearIngredientImage,
  createCategory,
  createIngredient,
  deleteDish,
  prepareCategoryImage,
  prepareDishImage,
  prepareIngredientImage,
  purgeOrphanCategoryImages,
  purgeOrphanDishImages,
  purgeOrphanIngredientImages,
  removeDishImage,
  reorderDishImages,
  setCategoryImage,
  setIngredientImage,
} from "../src/menu-catalog/index.ts";
import { newUploadName } from "../src/uploads/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { makePng } from "./image-fixtures.ts";
import { expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "dish-images-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

const PNG = makePng(64, 64);
const dishId = () => fx.dishes[0]?.id ?? "";
const manager = () => fx.actors.manager;
const files = () => readdirSync(dir).sort();
const coverPath = () =>
  fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dishId())).get()?.imagePath;

const add = async () => {
  const prepared = await prepareDishImage(fx.database.db, dishId(), PNG, dir, { gallery: true });
  return fx.database.writeTx((tx) => addDishImage(tx, manager(), dishId(), prepared));
};

describe("dish gallery (FR2.3, FR3.6)", () => {
  test("FR2.3 the first image becomes the cover and dish.image_path mirrors it", async () => {
    const { dish } = await add();
    expect(dish.images).toHaveLength(1);
    expect(coverPath()).toBe(dish.images[0]?.imageUrl.replace("/uploads/", "") ?? null);
    expect(dish.imageUrl).toBe(dish.images[0]?.imageUrl ?? null);
  });

  test("FR2.3 a dish holds at most 8 images; the ninth is refused before any file is written", async () => {
    for (let i = 0; i < MAX_DISH_IMAGES; i++) await add();
    const before = files().length;
    let thrown: unknown;
    try {
      await prepareDishImage(fx.database.db, dishId(), PNG, dir, { gallery: true });
    } catch (error) {
      thrown = error;
    }
    expect((thrown as { code?: string }).code).toBe("VALIDATION_FAILED");
    expect(files()).toHaveLength(before);
  });

  test("FR3.6 reordering sets the cover and keeps dish.image_path in step; a partial list is refused", async () => {
    await add();
    await add();
    const { dish } = await add();
    const ids = dish.images.map((i) => i.imageId);
    const reversed = [...ids].reverse();
    const out = fx.database.writeTx((tx) => reorderDishImages(tx, manager(), dishId(), reversed));
    expect(out.dish.images.map((i) => i.imageId)).toEqual(reversed);
    expect(out.info).toEqual({ action: "dish.image.order", targetId: dishId() });
    expect(coverPath()).toBe(out.dish.images[0]?.imageUrl.replace("/uploads/", ""));
    expectDomainError(
      () => fx.database.writeTx((tx) => reorderDishImages(tx, manager(), dishId(), reversed.slice(1))),
      "VALIDATION_FAILED",
    );
  });

  test("FR3.6 removing the cover promotes the next image and deletes the file only after commit", async () => {
    const first = (await add()).dish.images[0];
    const second = (await add()).dish.images[1];
    expect(files()).toHaveLength(2); // 64 px wide: only the main file of each image exists
    const out = fx.database.writeTx((tx) =>
      removeDishImage(tx, manager(), dishId(), first?.imageId ?? "", dir),
    );
    expect(out.dish.images.map((i) => i.imageId)).toEqual([second?.imageId ?? ""]);
    expect(coverPath()).toBe(second?.imageUrl.replace("/uploads/", "") ?? null);
    expect(files()).toHaveLength(1);
    // the last image: the cover becomes null
    fx.database.writeTx((tx) => removeDishImage(tx, manager(), dishId(), second?.imageId ?? "", dir));
    expect(coverPath()).toBeNull();
    expect(files()).toEqual([]);
  });

  test("NFR2 deleting a dish removes its gallery rows and files after the commit", async () => {
    await add();
    await add();
    fx.database.writeTx((tx) => deleteDish(tx, manager(), dishId(), dir, () => false));
    expect(files()).toEqual([]);
    expect(fx.database.db.select().from(schema.dishImage).all()).toEqual([]);
  });
});

describe("category and ingredient images (FR5.1, FR6.1)", () => {
  test("FR6.1 a category image is set, replaced (old file removed) and cleared", async () => {
    const created = fx.database.writeTx((tx) =>
      createCategory(tx, manager(), { name: "Specials", description: " Chef picks " }),
    );
    expect(created.category.description).toBe("Chef picks");
    const id = created.category.categoryId;
    const p1 = await prepareCategoryImage(fx.database.db, id, PNG, dir);
    const set1 = fx.database.writeTx((tx) => setCategoryImage(tx, manager(), id, p1));
    expect(set1.category.imageUrl).toMatch(/^\/uploads\/cat-[0-9a-f]{32}\.webp$/);
    const p2 = await prepareCategoryImage(fx.database.db, id, PNG, dir);
    fx.database.writeTx((tx) => setCategoryImage(tx, manager(), id, p2));
    expect(files()).toEqual([p2.fileName]);
    const cleared = fx.database.writeTx((tx) => clearCategoryImage(tx, manager(), id, dir));
    expect(cleared.category.imageUrl).toBeNull();
    expect(files()).toEqual([]);
  });

  test("FR5.1 an ingredient image is stored with the ing- prefix and cleared again", async () => {
    const ing = fx.database.writeTx((tx) =>
      createIngredient(tx, manager(), { name: "Beef", unit: "g", stockQty: 500 }),
    );
    expect(ing.ingredient.stockQty).toBe(500);
    const id = ing.ingredient.ingredientId;
    const prepared = await prepareIngredientImage(fx.database.db, id, PNG, dir);
    const set = fx.database.writeTx((tx) => setIngredientImage(tx, manager(), id, prepared));
    expect(set.ingredient.imageUrl).toBe(`/uploads/${prepared.fileName}`);
    expect(prepared.fileName).toMatch(/^ing-/);
    fx.database.writeTx((tx) => clearIngredientImage(tx, manager(), id, dir));
    expect(files()).toEqual([]);
  });

  test("FR5.1 a negative stock is refused with a field message", () => {
    const err = expectDomainError(
      () => fx.database.writeTx((tx) => createIngredient(tx, manager(), { name: "Salt", stockQty: -1 })),
      "VALIDATION_FAILED",
    );
    expect((err.details as { fields: Record<string, string> }).fields.stockQty).toBeDefined();
  });
});

describe("start-up purge keeps what the database references (NFR2)", () => {
  test("NFR2 gallery files, cat- and ing- files that rows reference survive; unreferenced ones go", async () => {
    const { dish } = await add();
    const kept = dish.images[0]?.imageUrl.replace("/uploads/", "") ?? "";
    const cat = fx.database.writeTx((tx) => createCategory(tx, manager(), { name: "Extras" }));
    const catFile = await prepareCategoryImage(fx.database.db, cat.category.categoryId, PNG, dir);
    fx.database.writeTx((tx) => setCategoryImage(tx, manager(), cat.category.categoryId, catFile));
    const ing = fx.database.writeTx((tx) => createIngredient(tx, manager(), { name: "Basil" }));
    const ingFile = await prepareIngredientImage(fx.database.db, ing.ingredient.ingredientId, PNG, dir);
    fx.database.writeTx((tx) => setIngredientImage(tx, manager(), ing.ingredient.ingredientId, ingFile));
    const strays = [
      newUploadName("dish", "webp"),
      newUploadName("category", "webp"),
      newUploadName("ingredient", "webp"),
    ];
    for (const name of strays) writeFileSync(join(dir, name), "x");

    purgeOrphanDishImages(fx.database.db, dir);
    purgeOrphanCategoryImages(fx.database.db, dir);
    purgeOrphanIngredientImages(fx.database.db, dir);

    expect(files().sort()).toEqual([kept, catFile.fileName, ingFile.fileName].sort());
    for (const name of strays) expect(existsSync(join(dir, name))).toBe(false);
  });
});
