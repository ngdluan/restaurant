// MenuCatalog administration of categories (U3, screen M4): list, create, rename, reorder, delete (BR16.1-BR16.4).
// Every check and write happens inside the caller's write transaction (reliability-design.md section 1).
import {
  type Actor,
  type AdminCategoryView,
  type CreateCategoryBody,
  DomainError,
  type PatchCategoryBody,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { displayName, nameKey } from "@app/db";
import { category, dish } from "@app/db/schema/menu-catalog";
import { and, asc, count, eq, max, ne } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import { ulid } from "../ids.ts";
import { type PreparedUpload, purgeOrphans, removeUploadAfterCommit } from "../uploads/index.ts";
import type { MenuActionInfo } from "./actions.ts";
import { dishImageSrcSet, dishImageUrl } from "./dish-image-urls.ts";
import { cleanupImageFile, prepareImageFile } from "./image-files.ts";

type CategoryRow = typeof category.$inferSelect;

export const CATEGORY_NAME_MAX = 60;
const NAME_TAKEN_MESSAGE = "This category name is taken.";

const view = (row: CategoryRow, dishCount: number): AdminCategoryView => ({
  categoryId: row.categoryId,
  name: row.name,
  description: row.description ?? "",
  imageUrl: dishImageUrl(row.imagePath),
  imageSrcSet: dishImageSrcSet(row.imagePath),
  sortOrder: row.sortOrder,
  dishCount,
});

export const CATEGORY_DESCRIPTION_MAX = 300;

/** FR6.1: an optional description of up to 300 characters after trimming; an empty one is stored as null. */
function checkDescription(raw: unknown): string | null {
  const text = typeof raw === "string" ? raw.trim() : null;
  if (text === null || text.length > CATEGORY_DESCRIPTION_MAX)
    throw new DomainError("VALIDATION_FAILED", {
      fields: { description: `Up to ${CATEGORY_DESCRIPTION_MAX} characters` },
    });
  return text === "" ? null : text;
}

/** BR16.1: 1-60 characters after trimming; the stored name is trimmed NFC, the key also lower-cased (vi). */
function checkName(raw: string): { name: string; key: string } {
  const name = displayName(raw);
  if (name.length < 1 || name.length > CATEGORY_NAME_MAX)
    throw new DomainError("VALIDATION_FAILED", {
      fields: { name: `Enter 1-${CATEGORY_NAME_MAX} characters` },
    });
  return { name, key: nameKey(raw) };
}

function assertNameFree(db: Db, key: string, exceptId?: string): void {
  const clash = db
    .select({ categoryId: category.categoryId })
    .from(category)
    .where(
      and(
        eq(category.nameKey, key),
        eq(category.archived, false),
        exceptId ? ne(category.categoryId, exceptId) : undefined,
      ),
    )
    .get();
  if (clash)
    throw new DomainError("NAME_TAKEN", { fields: { name: NAME_TAKEN_MESSAGE } }, NAME_TAKEN_MESSAGE);
}

function activeCategory(db: Db, categoryId: string): CategoryRow {
  const row = db.select().from(category).where(eq(category.categoryId, categoryId)).get();
  if (!row || row.archived) throw new DomainError("NOT_FOUND"); // an archived category cannot be edited
  return row;
}

/** Not archived dishes per category (hidden and sold-out ones count: BR16.4), one query. */
function dishCounts(db: Db): Map<string, number> {
  return new Map(
    db
      .select({ categoryId: dish.categoryId, n: count() })
      .from(dish)
      .where(eq(dish.archived, false))
      .groupBy(dish.categoryId)
      .all()
      .map((r) => [r.categoryId, r.n]),
  );
}

/** Not archived categories in the order of the customer tabs: sortOrder, then id so equal numbers stay stable. */
function orderedActive(db: Db): CategoryRow[] {
  return db
    .select()
    .from(category)
    .where(eq(category.archived, false))
    .orderBy(asc(category.sortOrder), asc(category.categoryId))
    .all();
}

/** GET /admin/categories: not archived categories by `sortOrder` with their dish count (two queries). */
export function listAdminCategories(db: Db): AdminCategoryView[] {
  const counts = dishCounts(db);
  return orderedActive(db).map((c) => view(c, counts.get(c.categoryId) ?? 0));
}

/** BR16.2: the new category goes last (max sortOrder over ALL categories, archived ones included, plus 1). */
export function createCategory(
  tx: Tx,
  actor: Actor,
  body: CreateCategoryBody,
): { category: AdminCategoryView; info: MenuActionInfo } {
  assertAdmin(actor);
  const { name, key } = checkName(body.name);
  const description = body.description !== undefined ? checkDescription(body.description) : null;
  assertNameFree(tx.db, key);
  const top =
    tx.db
      .select({ top: max(category.sortOrder) })
      .from(category)
      .get()?.top ?? 0;
  const row: CategoryRow = {
    categoryId: ulid(),
    name,
    nameKey: key,
    sortOrder: top + 1,
    archived: false,
    description,
    imagePath: null,
  };
  tx.db.insert(category).values(row).run();
  return { category: view(row, 0), info: { action: "category.create", targetId: row.categoryId } };
}

/**
 * BR16.1 and BR16.3: rename and/or move one place up or down. A move reads the WHOLE ordered list, swaps the
 * neighbours and renumbers 1..n, so two categories that share a sortOrder still swap. At the top (up) or bottom
 * (down) nothing changes and the current list comes back. `info` is null when nothing changed (no log line).
 */
export function patchCategory(
  tx: Tx,
  actor: Actor,
  categoryId: string,
  body: PatchCategoryBody,
): { categories: AdminCategoryView[]; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = activeCategory(tx.db, categoryId);
  let renamed = false;
  let described = false;
  // Validate both before writing either, so a bad description does not leave a half-applied rename.
  const checkedName = body.name !== undefined ? checkName(body.name) : null;
  const description = body.description !== undefined ? checkDescription(body.description) : undefined;
  if (checkedName) {
    assertNameFree(tx.db, checkedName.key, categoryId);
    if (checkedName.name !== row.name || checkedName.key !== row.nameKey) {
      tx.db
        .update(category)
        .set({ name: checkedName.name, nameKey: checkedName.key })
        .where(eq(category.categoryId, categoryId))
        .run();
      renamed = true;
    }
  }
  if (description !== undefined && description !== row.description) {
    tx.db.update(category).set({ description }).where(eq(category.categoryId, categoryId)).run();
    described = true;
  }
  let moved = false;
  if (body.move !== undefined) {
    const list = orderedActive(tx.db);
    const at = list.findIndex((c) => c.categoryId === categoryId);
    const to = body.move === "up" ? at - 1 : at + 1;
    if (at >= 0 && to >= 0 && to < list.length) {
      const [a, b] = [list[at], list[to]];
      if (a && b) {
        list[at] = b;
        list[to] = a;
      }
      list.forEach((c, i) => {
        if (c.sortOrder !== i + 1)
          tx.db
            .update(category)
            .set({ sortOrder: i + 1 })
            .where(eq(category.categoryId, c.categoryId))
            .run();
      });
      moved = true;
    }
  }
  const fields = [
    ...(renamed ? ["name"] : []),
    ...(described ? ["description"] : []),
    ...(moved && (renamed || described) ? ["move"] : []),
  ];
  const info: MenuActionInfo | null =
    renamed || described
      ? { action: "category.update", targetId: categoryId, fields }
      : moved
        ? { action: "category.move", targetId: categoryId, ...(body.move ? { after: body.move } : {}) }
        : null;
  return { categories: listAdminCategories(tx.db), info };
}

/**
 * BR16.4: a category that still holds a not archived dish (hidden or sold out included) is refused with the
 * count; otherwise it is archived (its archived dishes keep pointing at the row), and its name is free again.
 */
export function deleteCategory(
  tx: Tx,
  actor: Actor,
  categoryId: string,
): { result: "archived"; info: MenuActionInfo } {
  assertAdmin(actor);
  activeCategory(tx.db, categoryId);
  const used = tx.db
    .select({ n: count() })
    .from(dish)
    .where(and(eq(dish.categoryId, categoryId), eq(dish.archived, false)))
    .get()?.n;
  if (used) {
    throw new DomainError("CONFLICT_IN_USE", { count: used }, used === 1 ? "1 dish" : `${used} dishes`);
  }
  tx.db.update(category).set({ archived: true }).where(eq(category.categoryId, categoryId)).run();
  return { result: "archived", info: { action: "category.delete", targetId: categoryId } };
}

export type PreparedCategoryImage = PreparedUpload;

/** Outside the transaction (FR6.1, FR3.5): check content and size, make sure the category exists, write the file. */
export function prepareCategoryImage(
  db: Db,
  categoryId: string,
  bytes: Uint8Array,
  uploadsDir: string,
): Promise<PreparedCategoryImage> {
  return prepareImageFile("category", bytes, uploadsDir, () => {
    activeCategory(db, categoryId);
  });
}

export const cleanupCategoryImage = cleanupImageFile;

const viewOf = (db: Db, row: CategoryRow): AdminCategoryView =>
  view(row, dishCounts(db).get(row.categoryId) ?? 0);

/** Inside the transaction: point the category at the new file; the old file goes after the commit. */
export function setCategoryImage(
  tx: Tx,
  actor: Actor,
  categoryId: string,
  prepared: PreparedCategoryImage,
): { category: AdminCategoryView; info: MenuActionInfo } {
  assertAdmin(actor);
  const row = activeCategory(tx.db, categoryId);
  tx.db
    .update(category)
    .set({ imagePath: prepared.fileName })
    .where(eq(category.categoryId, categoryId))
    .run();
  removeUploadAfterCommit(tx, "category", prepared.uploadsDir, row.imagePath);
  return {
    category: viewOf(tx.db, { ...row, imagePath: prepared.fileName }),
    info: { action: "category.image.put", targetId: categoryId },
  };
}

/** Remove the image; a category with none changes nothing (idempotent, `info` null). */
export function clearCategoryImage(
  tx: Tx,
  actor: Actor,
  categoryId: string,
  uploadsDir: string,
): { category: AdminCategoryView; info: MenuActionInfo | null } {
  assertAdmin(actor);
  const row = activeCategory(tx.db, categoryId);
  if (!row.imagePath) return { category: viewOf(tx.db, row), info: null };
  tx.db.update(category).set({ imagePath: null }).where(eq(category.categoryId, categoryId)).run();
  removeUploadAfterCommit(tx, "category", uploadsDir, row.imagePath);
  return {
    category: viewOf(tx.db, { ...row, imagePath: null }),
    info: { action: "category.image.delete", targetId: categoryId },
  };
}

/** Start-up cleanup: delete `cat-*` files (and `.tmp` leftovers) that no category references. */
export function purgeOrphanCategoryImages(
  db: Db,
  uploadsDir: string,
  warn?: (message: string) => void,
): string[] {
  const referenced = new Set(
    db
      .select({ imagePath: category.imagePath })
      .from(category)
      .all()
      .flatMap((r) => (r.imagePath ? [r.imagePath] : [])),
  );
  return purgeOrphans("category", uploadsDir, referenced, warn);
}
