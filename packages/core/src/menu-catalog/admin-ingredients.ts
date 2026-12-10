// MenuCatalog administration of ingredients (U3, screen M6): list, create, edit, delete (BR17.1, BR17.2).
// Every check and write happens inside the caller's write transaction (reliability-design.md section 1).
import {
  type Actor,
  type AdminIngredientView,
  type CreateIngredientBody,
  DomainError,
  type PatchIngredientBody,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { displayName, nameKey } from "@app/db";
import { dish, dishIngredient, ingredient } from "@app/db/schema/menu-catalog";
import { and, asc, eq, ne } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import { ulid } from "../ids.ts";
import { type PreparedUpload, purgeOrphans, removeUploadAfterCommit } from "../uploads/index.ts";
import type { MenuActionInfo } from "./actions.ts";
import { dishImageSrcSet, dishImageUrl } from "./dish-image-urls.ts";
import { cleanupImageFile, prepareImageFile } from "./image-files.ts";

type IngredientRow = typeof ingredient.$inferSelect;

export const INGREDIENT_NAME_MAX = 60;
export const INGREDIENT_UNIT_MAX = 20;
const NAME_TAKEN_MESSAGE = "This ingredient name is taken.";

const view = (row: IngredientRow, usedIn: number): AdminIngredientView => ({
  ingredientId: row.ingredientId,
  name: row.name,
  unit: row.unit,
  stockQty: row.stockQty,
  imageUrl: dishImageUrl(row.imagePath),
  imageSrcSet: dishImageSrcSet(row.imagePath),
  usedIn,
});

export const STOCK_MAX = 1_000_000_000;

/** BR17.1: name 1-60 and unit 0-20 characters after trimming; FR5.1: stock >= 0. All errors come back together. */
function check(input: { name?: string; unit?: string | null; stockQty?: number }): {
  name?: string;
  key?: string;
  unit?: string | null;
  stockQty?: number;
} {
  const fields: Record<string, string> = {};
  const out: { name?: string; key?: string; unit?: string | null; stockQty?: number } = {};
  if (input.stockQty !== undefined) {
    if (
      typeof input.stockQty === "number" &&
      Number.isFinite(input.stockQty) &&
      input.stockQty >= 0 &&
      input.stockQty <= STOCK_MAX
    )
      out.stockQty = input.stockQty;
    else fields.stockQty = "Enter a number of 0 or more";
  }
  if (input.name !== undefined) {
    const name = displayName(input.name);
    if (name.length < 1 || name.length > INGREDIENT_NAME_MAX)
      fields.name = `Enter 1-${INGREDIENT_NAME_MAX} characters`;
    else {
      out.name = name;
      out.key = nameKey(input.name);
    }
  }
  if (input.unit !== undefined) {
    const unit = input.unit === null ? "" : displayName(input.unit);
    if (unit.length > INGREDIENT_UNIT_MAX) fields.unit = `Up to ${INGREDIENT_UNIT_MAX} characters`;
    else out.unit = unit === "" ? null : unit;
  }
  if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });
  return out;
}

function assertNameFree(db: Db, key: string, exceptId?: string): void {
  const clash = db
    .select({ ingredientId: ingredient.ingredientId })
    .from(ingredient)
    .where(and(eq(ingredient.nameKey, key), exceptId ? ne(ingredient.ingredientId, exceptId) : undefined))
    .get();
  if (clash)
    throw new DomainError("NAME_TAKEN", { fields: { name: NAME_TAKEN_MESSAGE } }, NAME_TAKEN_MESSAGE);
}

function existing(db: Db, ingredientId: string): IngredientRow {
  const row = db.select().from(ingredient).where(eq(ingredient.ingredientId, ingredientId)).get();
  if (!row) throw new DomainError("NOT_FOUND");
  return row;
}

/** How many not archived dishes use each ingredient: one read of the dishes, counted in memory (<= 200 x 30). */
function usage(db: Db): Map<string, number> {
  const used = new Map<string, number>();
  for (const d of db
    .select({ ingredientIds: dish.ingredientIds })
    .from(dish)
    .where(eq(dish.archived, false))
    .all())
    for (const id of new Set(d.ingredientIds)) used.set(id, (used.get(id) ?? 0) + 1);
  return used;
}

/** GET /admin/ingredients: every ingredient by name with the number of dishes that use it. */
export function listAdminIngredients(db: Db): AdminIngredientView[] {
  const used = usage(db);
  return db
    .select()
    .from(ingredient)
    .orderBy(asc(ingredient.nameKey), asc(ingredient.ingredientId))
    .all()
    .map((row) => view(row, used.get(row.ingredientId) ?? 0));
}

export function createIngredient(
  tx: Tx,
  actor: Actor,
  body: CreateIngredientBody,
): { ingredient: AdminIngredientView; info: MenuActionInfo } {
  assertAdmin(actor);
  const checked = check({
    name: body.name,
    ...(body.unit !== undefined ? { unit: body.unit } : {}),
    ...(body.stockQty !== undefined ? { stockQty: body.stockQty } : {}),
  });
  if (checked.name === undefined || checked.key === undefined)
    throw new DomainError("VALIDATION_FAILED", {
      fields: { name: `Enter 1-${INGREDIENT_NAME_MAX} characters` },
    });
  assertNameFree(tx.db, checked.key);
  const row: IngredientRow = {
    ingredientId: ulid(),
    name: checked.name,
    nameKey: checked.key,
    unit: checked.unit ?? null,
    imagePath: null,
    stockQty: checked.stockQty ?? 0,
  };
  tx.db.insert(ingredient).values(row).run();
  return { ingredient: view(row, 0), info: { action: "ingredient.create", targetId: row.ingredientId } };
}

/** BR17.1: rename and/or change the unit. `info` is null when nothing changed (no log line). */
export function patchIngredient(
  tx: Tx,
  actor: Actor,
  ingredientId: string,
  body: PatchIngredientBody,
): { ingredient: AdminIngredientView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = existing(tx.db, ingredientId);
  const checked = check({
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.unit !== undefined ? { unit: body.unit } : {}),
    ...(body.stockQty !== undefined ? { stockQty: body.stockQty } : {}),
  });
  const set: Partial<IngredientRow> = {};
  const fields: string[] = [];
  if (checked.name !== undefined && checked.key !== undefined) {
    assertNameFree(tx.db, checked.key, ingredientId);
    if (checked.name !== row.name || checked.key !== row.nameKey) {
      set.name = checked.name;
      set.nameKey = checked.key;
      fields.push("name");
    }
  }
  if (checked.unit !== undefined && checked.unit !== row.unit) {
    set.unit = checked.unit;
    fields.push("unit");
  }
  if (checked.stockQty !== undefined && checked.stockQty !== row.stockQty) {
    set.stockQty = checked.stockQty;
    fields.push("stockQty");
  }
  if (fields.length > 0)
    tx.db.update(ingredient).set(set).where(eq(ingredient.ingredientId, ingredientId)).run();
  const usedIn = usage(tx.db).get(ingredientId) ?? 0;
  return {
    ingredient: view({ ...row, ...set }, usedIn),
    info: fields.length > 0 ? { action: "ingredient.update", targetId: ingredientId, fields } : null,
  };
}

/**
 * BR17.2: refused with the count while a not archived dish uses it. Otherwise the id is removed from the archived
 * dishes that still list it and the ingredient is deleted, all in this one transaction, so no reference dangles.
 */
export function deleteIngredient(
  tx: Tx,
  actor: Actor,
  ingredientId: string,
): { result: "deleted"; info: MenuActionInfo } {
  assertAdmin(actor);
  existing(tx.db, ingredientId);
  const dishes = tx.db
    .select({ dishId: dish.dishId, archived: dish.archived, ingredientIds: dish.ingredientIds })
    .from(dish)
    .all()
    .filter((d) => d.ingredientIds.includes(ingredientId));
  const live = dishes.filter((d) => !d.archived).length;
  if (live > 0)
    throw new DomainError(
      "CONFLICT_IN_USE",
      { count: live },
      live === 1 ? "Used in 1 dish" : `Used in ${live} dishes`,
    );
  for (const d of dishes)
    tx.db
      .update(dish)
      .set({ ingredientIds: d.ingredientIds.filter((id) => id !== ingredientId) })
      .where(eq(dish.dishId, d.dishId))
      .run();
  tx.db.delete(dishIngredient).where(eq(dishIngredient.ingredientId, ingredientId)).run();
  tx.db.delete(ingredient).where(eq(ingredient.ingredientId, ingredientId)).run();
  return { result: "deleted", info: { action: "ingredient.delete", targetId: ingredientId } };
}

export type PreparedIngredientImage = PreparedUpload;

/** Outside the transaction (FR5.1, FR3.5): check content and size, make sure the ingredient exists, write the file. */
export function prepareIngredientImage(
  db: Db,
  ingredientId: string,
  bytes: Uint8Array,
  uploadsDir: string,
): Promise<PreparedIngredientImage> {
  return prepareImageFile("ingredient", bytes, uploadsDir, () => {
    existing(db, ingredientId);
  });
}

export const cleanupIngredientImage = cleanupImageFile;

/** Inside the transaction: point the ingredient at the new file; the old file goes after the commit. */
export function setIngredientImage(
  tx: Tx,
  actor: Actor,
  ingredientId: string,
  prepared: PreparedIngredientImage,
): { ingredient: AdminIngredientView; info: MenuActionInfo } {
  assertAdmin(actor);
  const row = existing(tx.db, ingredientId);
  tx.db
    .update(ingredient)
    .set({ imagePath: prepared.fileName })
    .where(eq(ingredient.ingredientId, ingredientId))
    .run();
  removeUploadAfterCommit(tx, "ingredient", prepared.uploadsDir, row.imagePath);
  return {
    ingredient: view({ ...row, imagePath: prepared.fileName }, usage(tx.db).get(ingredientId) ?? 0),
    info: { action: "ingredient.image.put", targetId: ingredientId },
  };
}

/** Remove the image; an ingredient with none changes nothing (idempotent, `info` null). */
export function clearIngredientImage(
  tx: Tx,
  actor: Actor,
  ingredientId: string,
  uploadsDir: string,
): { ingredient: AdminIngredientView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = existing(tx.db, ingredientId);
  const usedIn = usage(tx.db).get(ingredientId) ?? 0;
  if (!row.imagePath) return { ingredient: view(row, usedIn), info: null };
  tx.db.update(ingredient).set({ imagePath: null }).where(eq(ingredient.ingredientId, ingredientId)).run();
  removeUploadAfterCommit(tx, "ingredient", uploadsDir, row.imagePath);
  return {
    ingredient: view({ ...row, imagePath: null }, usedIn),
    info: { action: "ingredient.image.delete", targetId: ingredientId },
  };
}

/** Start-up cleanup: delete `ing-*` files (and `.tmp` leftovers) that no ingredient references. */
export function purgeOrphanIngredientImages(
  db: Db,
  uploadsDir: string,
  warn?: (message: string) => void,
): string[] {
  const referenced = new Set(
    db
      .select({ imagePath: ingredient.imagePath })
      .from(ingredient)
      .all()
      .flatMap((r) => (r.imagePath ? [r.imagePath] : [])),
  );
  return purgeOrphans("ingredient", uploadsDir, referenced, warn);
}
