// Dish image files (BR15.4): type from the CONTENT (never svg), random server-made name, three phases
// (prepare outside the transaction, set inside, cleanup on failure), old file removed after commit.
import {
  type Actor,
  type AdminDishView,
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_MAX_PIXELS,
  DISH_IMAGE_PIXELS_MESSAGE,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  DISH_IMAGE_WEBP_QUALITY,
  DISH_IMAGE_WIDTHS,
  DomainError,
  isDomainError,
  UPLOAD_EXTENSIONS,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { dish } from "@app/db/schema/menu-catalog";
import { eq, isNotNull } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import {
  newUploadName,
  type PreparedUpload,
  purgeOrphans,
  removeUploadAfterCommit,
  removeUploadFile,
  sniffImage,
  variantName,
  writeUploadFiles,
} from "../uploads/index.ts";
import type { MenuActionInfo } from "./actions.ts";
import { activeDish, toAdminDish } from "./admin-dishes.ts";

export type PreparedDishImage = PreparedUpload;

const imageError = (message: string) => new DomainError("VALIDATION_FAILED", { fields: { image: message } });

/**
 * Decode the upload and make the WebP copies: the largest is at most `DISH_IMAGE_WIDTHS` last (1200 px) wide, and
 * each smaller standard width is made only when the photo is wider than it (never enlarged). Bun.Image applies the
 * EXIF orientation while decoding, and the WebP output carries no EXIF, so the original is not kept (NFR4).
 * A file that cannot be decoded, or that expands to too many pixels, is the same "not an image" error.
 */
async function makeWebpCopies(bytes: Uint8Array): Promise<{ width: number; bytes: Uint8Array }[]> {
  let sourceWidth: number;
  try {
    const meta = await new Bun.Image(bytes).metadata();
    if (!(meta.width > 0 && meta.height > 0)) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
    if (meta.width * meta.height > DISH_IMAGE_MAX_PIXELS) throw imageError(DISH_IMAGE_PIXELS_MESSAGE);
    sourceWidth = meta.width;
  } catch (error) {
    throw isDomainError(error) ? error : imageError(DISH_IMAGE_TYPE_MESSAGE);
  }
  const largest = Math.min(sourceWidth, DISH_IMAGE_WIDTHS[DISH_IMAGE_WIDTHS.length - 1] ?? sourceWidth);
  const widths = [...DISH_IMAGE_WIDTHS.filter((w) => w < largest), largest];
  try {
    return await Promise.all(
      widths.map(async (width) => {
        const image = new Bun.Image(bytes);
        const sized = width < sourceWidth ? image.resize(width, undefined) : image;
        return { width, bytes: await sized.webp({ quality: DISH_IMAGE_WEBP_QUALITY }).bytes() };
      }),
    );
  } catch {
    throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  }
}

/**
 * Outside the transaction: check size and content, make sure the dish exists (so 5 MB is not written for a dish that
 * is gone), make the WebP copies and write them (`<name>.tmp`, then rename). The authoritative dish check is
 * repeated in `setDishImage`.
 */
export async function prepareDishImage(
  db: Db,
  dishId: string,
  bytes: Uint8Array,
  uploadsDir: string,
): Promise<PreparedDishImage> {
  if (bytes.byteLength === 0) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  if (bytes.byteLength > DISH_IMAGE_MAX_BYTES) throw imageError(DISH_IMAGE_SIZE_MESSAGE);
  const kind = sniffImage(bytes, UPLOAD_EXTENSIONS.dish);
  if (!kind) throw imageError(DISH_IMAGE_TYPE_MESSAGE);
  activeDish(db, dishId);
  const copies = await makeWebpCopies(bytes);
  // Re-check after the slow decode: the dish may have been archived meanwhile; the transaction checks again.
  activeDish(db, dishId);
  const fileName = newUploadName("dish", "webp");
  const largest = copies[copies.length - 1];
  const files = copies.map((copy) => ({
    fileName: copy === largest ? fileName : variantName(fileName, copy.width),
    bytes: copy.bytes,
  }));
  writeUploadFiles(uploadsDir, files);
  return { fileName, mime: "image/webp", uploadsDir };
}

/** Undo `prepareDishImage` when the transaction did not happen (never throws). */
export function cleanupDishImage(prepared: PreparedDishImage): void {
  removeUploadFile(prepared.uploadsDir, prepared.fileName);
}

/** Inside the transaction: point the dish at the new file; the old file goes after commit. */
export function setDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  prepared: PreparedDishImage,
): { dish: AdminDishView; info: MenuActionInfo } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  tx.db.update(dish).set({ imagePath: prepared.fileName }).where(eq(dish.dishId, dishId)).run();
  removeUploadAfterCommit(tx, "dish", prepared.uploadsDir, row.imagePath);
  return {
    dish: toAdminDish({ ...row, imagePath: prepared.fileName }),
    info: { action: "dish.image.put", targetId: dishId },
  };
}

/** Remove the image; a dish with none changes nothing (idempotent, `info` null). */
export function clearDishImage(
  tx: Tx,
  actor: Actor,
  dishId: string,
  uploadsDir: string,
): { dish: AdminDishView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  if (!row.imagePath) return { dish: toAdminDish(row), info: null };
  tx.db.update(dish).set({ imagePath: null }).where(eq(dish.dishId, dishId)).run();
  removeUploadAfterCommit(tx, "dish", uploadsDir, row.imagePath);
  return {
    dish: toAdminDish({ ...row, imagePath: null }),
    info: { action: "dish.image.delete", targetId: dishId },
  };
}

/** Start-up cleanup: delete `dish-*` files (and `.tmp` leftovers) that no dish references. */
export function purgeOrphanDishImages(
  db: Db,
  uploadsDir: string,
  warn?: (message: string) => void,
): string[] {
  const referenced = new Set(
    db
      .select({ imagePath: dish.imagePath })
      .from(dish)
      .where(isNotNull(dish.imagePath))
      .all()
      .map((r) => r.imagePath as string),
  );
  return purgeOrphans("dish", uploadsDir, referenced, warn);
}
