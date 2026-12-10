// MenuCatalog administration of dishes (U3, screens M4 and M5): list, create, edit, delete-or-archive
// (BR15.1-BR15.3, BR15.6-BR15.8). Every check and write happens inside the caller's write transaction, so a
// name check, a cart check and the write cannot be separated by another request (reliability-design.md section 1).
import {
  type Actor,
  type AdminDishView,
  type CreateDishBody,
  type DeleteDishResult,
  DomainError,
  discountPct,
  type PatchDishBody,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { displayName, nameKey } from "@app/db";
import { category, dish, ingredient } from "@app/db/schema/menu-catalog";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import { ulid } from "../ids.ts";
import { removeUploadAfterCommit } from "../uploads/index.ts";
import type { MenuActionInfo } from "./actions.ts";
import { dishImageSrcSet, dishImageUrl } from "./dish-image-urls.ts";

export type DishRow = typeof dish.$inferSelect;

export const DISH_NAME_MAX = 80;
export const DISH_DESCRIPTION_MAX = 500;
export const PRICE_MAX = 100_000_000;
export const KCAL_MAX = 10_000;
export const MAX_DISH_INGREDIENTS = 30;
const NAME_TAKEN_MESSAGE = "This dish name is taken.";
const PRICE_ORDER_MESSAGE = "Selling price cannot be higher than the original price.";

/** The admin view of a dish row (BR15.6: an archived row never reaches a screen, but the flag is shown as stored). */
export function toAdminDish(row: DishRow): AdminDishView {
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
    imageUrl: dishImageUrl(row.imagePath),
    imageSrcSet: dishImageSrcSet(row.imagePath),
    hidden: row.hidden,
    soldOut: row.soldOut,
    archived: row.archived,
    everOrdered: row.everOrdered,
    ingredientIds: row.ingredientIds,
  };
}

/** A dish that exists and is not archived; an archived dish is gone for every admin operation (BR15.4-BR15.6). */
export function activeDish(db: Db, dishId: string): DishRow {
  const row = db.select().from(dish).where(eq(dish.dishId, dishId)).get();
  if (!row || row.archived) throw new DomainError("NOT_FOUND");
  return row;
}

/** What a valid save carries. `create` has every field; `patch` only the ones the request sent. */
export interface ValidDishInput {
  name?: string;
  nameKey?: string;
  categoryId?: string;
  description?: string | null;
  sellingPrice?: number;
  originalPrice?: number | null;
  kcal?: number | null;
  bestPick?: boolean;
  ingredientIds?: string[];
}

const isMoney = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= PRICE_MAX;

/**
 * BR15.1, BR15.3, BR15.7: checks every field and reports ALL the errors at once, one message per field name
 * (`name`, `categoryId`, `description`, `sellingPrice`, `originalPrice`, `kcal`, `ingredientIds`). With
 * `current` (a patch) only the fields that are present are checked; the price order is checked against the
 * merged values. Unknown properties (`discountPct`, `embedding`, ...) are never read: BR15.3 and BR15.8.
 */
export function validateDishInput(
  db: Db,
  input: CreateDishBody | PatchDishBody,
  current?: DishRow,
): ValidDishInput {
  const fields: Record<string, string> = {};
  const out: ValidDishInput = {};
  const create = current === undefined;
  const given = input as Record<string, unknown>;

  if (given.name !== undefined || create) {
    const name = typeof given.name === "string" ? displayName(given.name) : "";
    if (name.length < 1 || name.length > DISH_NAME_MAX) fields.name = `Enter 1-${DISH_NAME_MAX} characters`;
    else {
      out.name = name;
      out.nameKey = nameKey(name);
    }
  }
  if (given.description !== undefined) {
    const description = typeof given.description === "string" ? given.description.trim() : null;
    if (description === null || description.length > DISH_DESCRIPTION_MAX)
      fields.description = `Up to ${DISH_DESCRIPTION_MAX} characters`;
    else out.description = description === "" ? null : description;
  }
  if (given.sellingPrice !== undefined || create) {
    if (isMoney(given.sellingPrice)) out.sellingPrice = given.sellingPrice;
    else fields.sellingPrice = "Enter a whole number from 0 to 100,000,000";
  }
  if (given.originalPrice !== undefined) {
    if (given.originalPrice === null) out.originalPrice = null;
    else if (isMoney(given.originalPrice)) out.originalPrice = given.originalPrice;
    else fields.originalPrice = "Enter a whole number from 0 to 100,000,000";
  }
  if (given.kcal !== undefined) {
    if (given.kcal === null) out.kcal = null;
    else if (
      typeof given.kcal === "number" &&
      Number.isInteger(given.kcal) &&
      given.kcal >= 0 &&
      given.kcal <= KCAL_MAX
    )
      out.kcal = given.kcal;
    else
      fields.kcal = `Enter a whole number from 0 to ${KCAL_MAX.toLocaleString("en-US")}, or leave it empty`;
  }
  if (given.bestPick !== undefined) {
    if (typeof given.bestPick === "boolean") out.bestPick = given.bestPick;
    else fields.bestPick = "Must be true or false";
  }
  if (given.categoryId !== undefined || create) {
    const id = typeof given.categoryId === "string" ? given.categoryId : "";
    const found = id
      ? db
          .select({ categoryId: category.categoryId })
          .from(category)
          .where(and(eq(category.categoryId, id), eq(category.archived, false)))
          .get()
      : undefined;
    if (found) out.categoryId = id;
    else fields.categoryId = "Choose a category";
  }
  if (given.ingredientIds !== undefined) {
    const ids = given.ingredientIds;
    if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) {
      fields.ingredientIds = "Choose ingredients from the list";
    } else if (ids.length > MAX_DISH_INGREDIENTS) {
      fields.ingredientIds = `Up to ${MAX_DISH_INGREDIENTS} ingredients`;
    } else if (new Set(ids).size !== ids.length) {
      fields.ingredientIds = "Each ingredient can be added only once";
    } else {
      const found = ids.length
        ? db
            .select({ ingredientId: ingredient.ingredientId })
            .from(ingredient)
            .where(inArray(ingredient.ingredientId, ids))
            .all().length
        : 0;
      if (found !== ids.length) fields.ingredientIds = "An ingredient no longer exists";
      else out.ingredientIds = [...ids];
    }
  }

  // BR15.3: a given original price must not be below the selling price (merged with what is stored on a patch).
  if (out.sellingPrice !== undefined || out.originalPrice !== undefined) {
    const selling = out.sellingPrice ?? current?.sellingPrice;
    const original = out.originalPrice !== undefined ? out.originalPrice : (current?.originalPrice ?? null);
    const pricesOk = !fields.sellingPrice && !fields.originalPrice;
    if (pricesOk && original !== null && selling !== undefined && original < selling)
      fields.sellingPrice = PRICE_ORDER_MESSAGE;
  }

  if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });
  return out;
}

/** BR15.2: no other dish that is not archived holds this key (an archived dish does not hold its name). */
function assertNameFree(db: Db, key: string, exceptDishId?: string): void {
  const clash = db
    .select({ dishId: dish.dishId })
    .from(dish)
    .where(
      and(
        eq(dish.nameKey, key),
        eq(dish.archived, false),
        exceptDishId ? ne(dish.dishId, exceptDishId) : undefined,
      ),
    )
    .get();
  if (clash)
    throw new DomainError("NAME_TAKEN", { fields: { name: NAME_TAKEN_MESSAGE } }, NAME_TAKEN_MESSAGE);
}

/** GET /admin/dishes: every dish that is not archived, by name, with what M4 and M5 need (one query). */
export function listAdminDishes(db: Db): AdminDishView[] {
  return db
    .select()
    .from(dish)
    .where(eq(dish.archived, false))
    .orderBy(asc(dish.nameKey), asc(dish.dishId))
    .all()
    .map(toAdminDish);
}

export function createDish(
  tx: Tx,
  actor: Actor,
  body: CreateDishBody,
): { dish: AdminDishView; info: MenuActionInfo } {
  assertAdmin(actor);
  const v = validateDishInput(tx.db, body);
  if (
    v.name === undefined ||
    v.nameKey === undefined ||
    v.categoryId === undefined ||
    v.sellingPrice === undefined
  )
    throw new DomainError("VALIDATION_FAILED"); // unreachable: create requires these and reported them above
  assertNameFree(tx.db, v.nameKey);
  const originalPrice = v.originalPrice ?? null;
  const row: DishRow = {
    dishId: ulid(),
    categoryId: v.categoryId,
    name: v.name,
    nameKey: v.nameKey,
    description: v.description ?? null,
    sellingPrice: v.sellingPrice,
    originalPrice,
    discountPct: discountPct(originalPrice, v.sellingPrice), // BR15.3: always computed here, never taken from the client
    kcal: v.kcal ?? null,
    bestPick: v.bestPick ?? false,
    imagePath: null,
    hidden: false,
    soldOut: false,
    archived: false,
    everOrdered: false,
    ingredientIds: v.ingredientIds ?? [],
    embedding: null, // BR15.8: always empty
  };
  tx.db.insert(dish).values(row).run();
  return { dish: toAdminDish(row), info: { action: "dish.create", targetId: row.dishId } };
}

/**
 * BR15.1-BR15.3, BR15.7: edit the fields that were sent; the others keep their value. `discountPct` is computed
 * again whenever a price was sent. Hidden, Sold out and the image have their own routes and are never touched.
 * `info` is null when nothing changed (no log line).
 */
export function patchDish(
  tx: Tx,
  actor: Actor,
  dishId: string,
  body: PatchDishBody,
): { dish: AdminDishView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  const v = validateDishInput(tx.db, body, row);

  const set: Partial<DishRow> = {};
  const changed: string[] = [];
  const note = <K extends keyof DishRow>(column: K, value: DishRow[K], label: string) => {
    if (JSON.stringify(row[column]) === JSON.stringify(value)) return;
    set[column] = value;
    changed.push(label);
  };
  if (v.name !== undefined && v.nameKey !== undefined) {
    if (v.nameKey !== row.nameKey) assertNameFree(tx.db, v.nameKey, dishId);
    if (v.name !== row.name) {
      set.name = v.name;
      changed.push("name");
    }
    if (v.nameKey !== row.nameKey) set.nameKey = v.nameKey;
  }
  if (v.categoryId !== undefined) note("categoryId", v.categoryId, "categoryId");
  if (v.description !== undefined) note("description", v.description, "description");
  if (v.sellingPrice !== undefined) note("sellingPrice", v.sellingPrice, "sellingPrice");
  if (v.originalPrice !== undefined) note("originalPrice", v.originalPrice, "originalPrice");
  if (v.kcal !== undefined) note("kcal", v.kcal, "kcal");
  if (v.bestPick !== undefined) note("bestPick", v.bestPick, "bestPick");
  if (v.ingredientIds !== undefined) note("ingredientIds", v.ingredientIds, "ingredientIds");
  if (set.sellingPrice !== undefined || set.originalPrice !== undefined)
    set.discountPct = discountPct(
      set.originalPrice !== undefined ? set.originalPrice : row.originalPrice,
      set.sellingPrice ?? row.sellingPrice,
    );
  else if (row.discountPct === null && changed.length > 0) set.discountPct = 0;

  if (Object.keys(set).length > 0) tx.db.update(dish).set(set).where(eq(dish.dishId, dishId)).run();
  return {
    dish: toAdminDish({ ...row, ...set }),
    info: changed.length > 0 ? { action: "dish.update", targetId: dishId, fields: changed } : null,
  };
}

/**
 * BR15.6: a dish that was ever ordered, or that is still in a cart line, is archived (so old orders keep their name
 * and price and the foreign keys hold); any other dish is deleted for real. Both the reads and the write are in this
 * transaction, so a line added by another request cannot slip in between. The image file goes after the commit.
 */
export function deleteDish(
  tx: Tx,
  actor: Actor,
  dishId: string,
  uploadsDir: string,
  /** SharedCart's lookup (a block only touches its own tables): is the dish still in any cart line? */
  dishInAnyCart: (db: Db, dishId: string) => boolean,
): { result: DeleteDishResult; info: MenuActionInfo } {
  assertAdmin(actor);
  const row = activeDish(tx.db, dishId);
  const inCart = dishInAnyCart(tx.db, dishId);
  removeUploadAfterCommit(tx, "dish", uploadsDir, row.imagePath);
  if (row.everOrdered || inCart) {
    tx.db.update(dish).set({ archived: true, imagePath: null }).where(eq(dish.dishId, dishId)).run();
    return { result: { result: "archived" }, info: { action: "dish.archive", targetId: dishId } };
  }
  tx.db.delete(dish).where(eq(dish.dishId, dishId)).run();
  return { result: { result: "deleted" }, info: { action: "dish.delete", targetId: dishId } };
}
