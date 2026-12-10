// Dish images (BR15.4, FR2): a dish owns an ordered gallery of at most MAX_DISH_IMAGES pictures (`dish_image`); the
// first is the cover and `dish.image_path` always mirrors it, so every place that shows "the dish image" is unchanged.
// Files follow the three phases of image-files.ts; the old single-image routes act on the cover.
import { type Actor, type AdminDishView, DomainError, MAX_DISH_IMAGES } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { dish, dishImage } from "@app/db/schema/menu-catalog";
import { and, eq, isNotNull } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import { ulid } from "../ids.ts";
import { type PreparedUpload, purgeOrphans, removeUploadAfterCommit } from "../uploads/index.ts";
import type { MenuActionInfo } from "./actions.ts";
import { activeDish, adminDish } from "./admin-dishes.ts";
import { galleryRows, syncCover, writeGalleryOrder } from "./dish-gallery.ts";
import { cleanupImageFile, imageError, prepareImageFile } from "./image-files.ts";

export type PreparedDishImage = PreparedUpload;

export const GALLERY_FULL_MESSAGE = `A dish can have up to ${MAX_DISH_IMAGES} images.`;

/**
 * Outside the transaction: check size and content, make sure the dish exists (so 5 MB is not written for a dish that
 * is gone), make the WebP copies and write them. With `gallery` the dish must also have room for one more image.
 * The authoritative checks are repeated inside the transaction.
 */
export function prepareDishImage(
  db: Db,
  dishId: string,
  bytes: Uint8Array,
  uploadsDir: string,
  options: { gallery?: boolean } = {},
): Promise<PreparedDishImage> {
  return prepareImageFile("dish", bytes, uploadsDir, () => {
    activeDish(db, dishId);
    if (options.gallery && galleryRows(db, dishId).length >= MAX_DISH_IMAGES)
      throw imageError(GALLERY_FULL_MESSAGE);
  });
}

/** Undo `prepareDishImage` when the transaction did not happen (never throws). */
export const cleanupDishImage = cleanupImageFile;

const fresh = (tx: Tx, dishId: string): AdminDishView => adminDish(tx.db, activeDish(tx.db, dishId));

/** FR2.3, FR3.5: add one image at the end of the gallery (at most 8); the first image of a dish becomes its cover. */
export function addDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  prepared: PreparedDishImage,
): { dish: AdminDishView; info: MenuActionInfo } {
  assertAdmin(actor);
  activeDish(tx.db, dishId);
  const rows = galleryRows(tx.db, dishId);
  if (rows.length >= MAX_DISH_IMAGES) throw imageError(GALLERY_FULL_MESSAGE);
  tx.db
    .insert(dishImage)
    .values({ imageId: ulid(), dishId, imagePath: prepared.fileName, sortOrder: rows.length })
    .run();
  syncCover(tx.db, dishId);
  return { dish: fresh(tx, dishId), info: { action: "dish.image.add", targetId: dishId } };
}

/**
 * FR3.6: the complete new order of the gallery (cover first). The list must name every current image exactly once;
 * anything else is refused. `info` is null when the order did not change.
 */
export function reorderDishImages(
  tx: Tx,
  actor: Actor,
  dishId: string,
  imageIds: readonly string[],
): { dish: AdminDishView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  activeDish(tx.db, dishId);
  const rows = galleryRows(tx.db, dishId);
  const current = rows.map((r) => r.imageId);
  const sameSet =
    imageIds.length === current.length &&
    new Set(imageIds).size === imageIds.length &&
    imageIds.every((id) => current.includes(id));
  if (!sameSet)
    throw new DomainError("VALIDATION_FAILED", {
      fields: { imageIds: "List every image of the dish exactly once" },
    });
  const changed = imageIds.some((id, i) => id !== current[i]);
  if (changed) {
    writeGalleryOrder(tx.db, dishId, [...imageIds]);
    syncCover(tx.db, dishId);
  }
  return {
    dish: fresh(tx, dishId),
    info: changed ? { action: "dish.image.order", targetId: dishId } : null,
  };
}

/** FR3.6: remove one image; the next one becomes the cover when it was the cover. The files go after the commit. */
export function removeDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  imageId: string,
  uploadsDir: string,
): { dish: AdminDishView; info: MenuActionInfo } {
  assertAdmin(actor);
  activeDish(tx.db, dishId);
  const target = tx.db
    .select()
    .from(dishImage)
    .where(and(eq(dishImage.imageId, imageId), eq(dishImage.dishId, dishId)))
    .get();
  if (!target) throw new DomainError("NOT_FOUND");
  tx.db.delete(dishImage).where(eq(dishImage.imageId, imageId)).run();
  writeGalleryOrder(tx.db, dishId, []);
  syncCover(tx.db, dishId);
  removeUploadAfterCommit(tx, "dish", uploadsDir, target.imagePath);
  return { dish: fresh(tx, dishId), info: { action: "dish.image.delete", targetId: dishId } };
}

/** Old single-image route: the new file becomes the cover (replacing the old cover, whose file goes after commit). */
export function setDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  prepared: PreparedDishImage,
): { dish: AdminDishView; info: MenuActionInfo } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  const cover = galleryRows(tx.db, dishId)[0];
  const old = cover?.imagePath ?? row.imagePath;
  if (cover)
    tx.db
      .update(dishImage)
      .set({ imagePath: prepared.fileName })
      .where(eq(dishImage.imageId, cover.imageId))
      .run();
  else
    tx.db
      .insert(dishImage)
      .values({ imageId: ulid(), dishId, imagePath: prepared.fileName, sortOrder: 0 })
      .run();
  syncCover(tx.db, dishId);
  removeUploadAfterCommit(tx, "dish", prepared.uploadsDir, old);
  return { dish: fresh(tx, dishId), info: { action: "dish.image.put", targetId: dishId } };
}

/** Old single-image route: remove the cover; a dish with no image changes nothing (idempotent, `info` null). */
export function clearDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  uploadsDir: string,
): { dish: AdminDishView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  const cover = galleryRows(tx.db, dishId)[0];
  const old = cover?.imagePath ?? row.imagePath;
  if (!old) return { dish: fresh(tx, dishId), info: null };
  if (cover) {
    tx.db.delete(dishImage).where(eq(dishImage.imageId, cover.imageId)).run();
    writeGalleryOrder(tx.db, dishId, []);
  }
  syncCover(tx.db, dishId);
  removeUploadAfterCommit(tx, "dish", uploadsDir, old);
  return { dish: fresh(tx, dishId), info: { action: "dish.image.delete", targetId: dishId } };
}

/** Start-up cleanup: delete `dish-*` files (and `.tmp` leftovers) that no dish or gallery row references. */
export function purgeOrphanDishImages(
  db: Db,
  uploadsDir: string,
  warn?: (message: string) => void,
): string[] {
  const referenced = new Set([
    ...db
      .select({ imagePath: dish.imagePath })
      .from(dish)
      .where(isNotNull(dish.imagePath))
      .all()
      .map((r) => r.imagePath as string),
    ...db
      .select({ imagePath: dishImage.imagePath })
      .from(dishImage)
      .all()
      .map((r) => r.imagePath),
  ]);
  return purgeOrphans("dish", uploadsDir, referenced, warn);
}
