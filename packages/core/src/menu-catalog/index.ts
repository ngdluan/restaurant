import { type Category, type Dish, DomainError, type Menu } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { category, dish, ingredient } from "@app/db/schema/menu-catalog";
import { and, asc, eq, inArray } from "drizzle-orm";
import { dishImageSrcSet, dishImageUrl, dishThumbUrl } from "./dish-image-urls.ts";

export * from "./actions.ts";
export * from "./admin-categories.ts";
export * from "./admin-dishes.ts";
export * from "./admin-ingredients.ts";
export * from "./availability.ts";
export * from "./dish-gallery.ts";
export * from "./dish-image.ts";
export * from "./image-files.ts";

/** The customer view of a dish (BR18.1); `ingredientNames` are looked up by the caller in one read. */
export function toDish(row: typeof dish.$inferSelect, ingredientNames: ReadonlyMap<string, string>): Dish {
  return {
    dishId: row.dishId,
    categoryId: row.categoryId,
    name: row.name,
    description: row.description ?? "",
    sellingPrice: row.sellingPrice,
    originalPrice: row.originalPrice ?? null,
    discountPct: row.discountPct ?? 0,
    kcal: row.kcal ?? null,
    bestPick: row.bestPick,
    soldOut: row.soldOut,
    imageUrl: dishImageUrl(row.imagePath),
    imageSrcSet: dishImageSrcSet(row.imagePath),
    // Names in the order they were attached; an id that points nowhere (a dangling reference) is skipped.
    ingredients: row.ingredientIds.flatMap((id) => {
      const name = ingredientNames.get(id);
      return name === undefined ? [] : [name];
    }),
  };
}

/**
 * BR4.1, BR18.1: categories not archived (by sortOrder) that still have an on-sale dish, and dishes that are not
 * hidden or archived, grouped by category order and sorted by name. Exactly THREE reads whatever the menu size
 * (categories, dishes, the whole ingredient table joined in memory), so 200 dishes with 30 ingredients each is
 * not an N+1 (NFR2.10).
 */
export function listOnSale(db: Db): Menu {
  const cats = db
    .select()
    .from(category)
    .where(eq(category.archived, false))
    .orderBy(asc(category.sortOrder), asc(category.categoryId))
    .all();
  const catIds = new Set(cats.map((c) => c.categoryId));
  const rows = db
    .select()
    .from(dish)
    .where(and(eq(dish.hidden, false), eq(dish.archived, false)))
    .orderBy(asc(dish.nameKey), asc(dish.dishId)) // the same order as M4 (admin-dishes), so C1 and M4 agree
    .all()
    .filter((d) => catIds.has(d.categoryId));
  const names = new Map(
    db
      .select({ ingredientId: ingredient.ingredientId, name: ingredient.name })
      .from(ingredient)
      .all()
      .map((i) => [i.ingredientId, i.name]),
  );
  const order = new Map(cats.map((c, i) => [c.categoryId, i]));
  rows.sort((a, b) => (order.get(a.categoryId) ?? 0) - (order.get(b.categoryId) ?? 0));
  const withDishes = new Set(rows.map((d) => d.categoryId));
  const categories: Category[] = cats
    .filter((c) => withDishes.has(c.categoryId))
    .map((c) => ({ categoryId: c.categoryId, name: c.name, sortOrder: c.sortOrder }));
  return { categories, dishes: rows.map((r) => toDish(r, names)) };
}

export interface SellableDish {
  dishId: string;
  name: string;
  sellingPrice: number;
}

/** C13 getSellable: throws DISH_UNAVAILABLE (details.dishIds) for any dish that cannot be ordered now. */
export function getSellable(db: Db, dishIds: string[]): Map<string, SellableDish> {
  const unique = [...new Set(dishIds)];
  const rows = unique.length ? db.select().from(dish).where(inArray(dish.dishId, unique)).all() : [];
  const cats = new Map(
    db
      .select()
      .from(category)
      .all()
      .map((c) => [c.categoryId, c]),
  );
  const ok = new Map<string, SellableDish>();
  for (const r of rows) {
    const cat = cats.get(r.categoryId);
    if (!r.hidden && !r.archived && !r.soldOut && cat && !cat.archived) {
      ok.set(r.dishId, { dishId: r.dishId, name: r.name, sellingPrice: r.sellingPrice });
    }
  }
  const missing = unique.filter((id) => !ok.has(id));
  if (missing.length > 0) {
    const names = rows.filter((r) => missing.includes(r.dishId)).map((r) => r.name);
    // BR20.10: one dish -> "<name> is no longer available"; several -> "<A>, <B> are no longer available".
    throw new DomainError(
      "DISH_UNAVAILABLE",
      { dishIds: missing },
      names.length === 1
        ? `${names[0]} is no longer available`
        : names.length > 1
          ? `${names.join(", ")} are no longer available`
          : undefined,
    );
  }
  return ok;
}

/** Current names and prices for any dishes (cart display, even if no longer sellable). */
export function getDishes(db: Db, dishIds: string[]): Map<string, SellableDish> {
  const unique = [...new Set(dishIds)];
  if (unique.length === 0) return new Map();
  return new Map(
    db
      .select()
      .from(dish)
      .where(inArray(dish.dishId, unique))
      .all()
      .map((r) => [r.dishId, { dishId: r.dishId, name: r.name, sellingPrice: r.sellingPrice }]),
  );
}

/** FR2.7: the small photo URL per dish (null without a photo) for the kitchen board; unknown dishes are absent. */
export function getDishThumbs(db: Db, dishIds: string[]): Map<string, string | null> {
  const unique = [...new Set(dishIds)];
  if (unique.length === 0) return new Map();
  return new Map(
    db
      .select({ dishId: dish.dishId, imagePath: dish.imagePath })
      .from(dish)
      .where(inArray(dish.dishId, unique))
      .all()
      .map((r) => [r.dishId, dishThumbUrl(r.imagePath)]),
  );
}

/** Only Ordering calls this, inside the order tx. */
export function markEverOrdered(tx: Tx, dishIds: string[]): void {
  const unique = [...new Set(dishIds)];
  if (unique.length === 0) return;
  tx.db.update(dish).set({ everOrdered: true }).where(inArray(dish.dishId, unique)).run();
}
