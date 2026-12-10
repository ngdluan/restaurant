// Data access for the dish gallery (`dish_image`) and the dish-ingredient quantities (`dish_ingredient`).
// A leaf file (it imports no other menu-catalog file) so the admin views and the services can both use it.
import type { DishImageView, DishIngredientInput } from "@app/contracts";
import type { Db } from "@app/db";
import { dish, dishImage, dishIngredient } from "@app/db/schema/menu-catalog";
import { asc, eq, inArray } from "drizzle-orm";
import { dishImageSrcSet, dishImageUrl } from "./dish-image-urls.ts";

export interface DishExtras {
  images: DishImageView[];
  ingredients: DishIngredientInput[];
}

export const EMPTY_EXTRAS: DishExtras = { images: [], ingredients: [] };

/** The gallery rows of one dish in order (cover first). */
export function galleryRows(db: Db, dishId: string): (typeof dishImage.$inferSelect)[] {
  return db
    .select()
    .from(dishImage)
    .where(eq(dishImage.dishId, dishId))
    .orderBy(asc(dishImage.sortOrder), asc(dishImage.imageId))
    .all();
}

/** Make `dish.image_path` the file of the first gallery image (null when the gallery is empty). */
export function syncCover(db: Db, dishId: string): string | null {
  const first = galleryRows(db, dishId)[0];
  const imagePath = first?.imagePath ?? null;
  db.update(dish).set({ imagePath }).where(eq(dish.dishId, dishId)).run();
  return imagePath;
}

/** Renumber a dish's gallery 0..n-1 in the order given (ids not named keep their relative order, last). */
export function writeGalleryOrder(db: Db, dishId: string, orderedIds: string[]): void {
  const rows = galleryRows(db, dishId);
  const rest = rows.map((r) => r.imageId).filter((id) => !orderedIds.includes(id));
  [...orderedIds, ...rest].forEach((imageId, index) => {
    db.update(dishImage).set({ sortOrder: index }).where(eq(dishImage.imageId, imageId)).run();
  });
}

/**
 * Gallery and ingredient quantities for the given dishes (all dishes when `dishIds` is null): two reads whatever
 * the number of dishes, so the admin list is not an N+1.
 */
export function loadDishExtras(db: Db, dishIds: string[] | null): Map<string, DishExtras> {
  const out = new Map<string, DishExtras>();
  if (dishIds !== null && dishIds.length === 0) return out;
  const ensure = (dishId: string): DishExtras => {
    let entry = out.get(dishId);
    if (!entry) {
      entry = { images: [], ingredients: [] };
      out.set(dishId, entry);
    }
    return entry;
  };
  const images =
    dishIds === null
      ? db.select().from(dishImage).orderBy(asc(dishImage.sortOrder), asc(dishImage.imageId)).all()
      : db
          .select()
          .from(dishImage)
          .where(inArray(dishImage.dishId, dishIds))
          .orderBy(asc(dishImage.sortOrder), asc(dishImage.imageId))
          .all();
  for (const row of images) {
    const url = dishImageUrl(row.imagePath);
    if (url)
      ensure(row.dishId).images.push({
        imageId: row.imageId,
        imageUrl: url,
        imageSrcSet: dishImageSrcSet(row.imagePath),
      });
  }
  const links =
    dishIds === null
      ? db.select().from(dishIngredient).all()
      : db.select().from(dishIngredient).where(inArray(dishIngredient.dishId, dishIds)).all();
  for (const row of links)
    ensure(row.dishId).ingredients.push({ ingredientId: row.ingredientId, quantity: row.quantity });
  return out;
}

/** Replace the quantity rows of one dish; the caller keeps `dish.ingredient_ids` in step. */
export function replaceDishIngredients(db: Db, dishId: string, items: readonly DishIngredientInput[]): void {
  db.delete(dishIngredient).where(eq(dishIngredient.dishId, dishId)).run();
  if (items.length === 0) return;
  db.insert(dishIngredient)
    .values(items.map((i) => ({ dishId, ingredientId: i.ingredientId, quantity: i.quantity })))
    .run();
}
