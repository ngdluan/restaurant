import { eq } from "drizzle-orm";
import type { AppDatabase, Db } from "./index.ts";
import { nameKey } from "./name-key.ts";
import { diningTable } from "./schema/floor-plan.ts";
import { category, dish, ingredient } from "./schema/menu-catalog.ts";

export type NameKeyEntity = "table" | "category" | "dish" | "ingredient";

export interface EnsureNameKeysResult {
  /** Rows whose `name_key` was rewritten. */
  updated: number;
  /** Rewritten rows per SQL table (`dining_table`, `category`, `dish`, `ingredient`); only tables with changes. */
  byEntity: Partial<Record<"dining_table" | "category" | "dish" | "ingredient", number>>;
  /** Entities whose active rows collide on the full key; nothing is changed when this is not empty. */
  duplicates: { entity: NameKeyEntity; key: string; names: string[] }[];
}

export interface EnsureTableKeysResult {
  updated: number;
  duplicates: { key: string; names: string[] }[];
}

interface KeyRow {
  id: string;
  name: string;
  key: string;
  /** Rows that are archived do not take part in the unique index (and never collide). Ingredients: always false. */
  archived: boolean;
}

interface EntityAccess {
  read(db: Db): KeyRow[];
  write(db: Db, id: string, key: string): void;
}

const ENTITIES: Record<NameKeyEntity, EntityAccess> = {
  table: {
    read: (db) =>
      db
        .select({
          id: diningTable.tableId,
          name: diningTable.name,
          key: diningTable.nameKey,
          archived: diningTable.archived,
        })
        .from(diningTable)
        .all(),
    write: (db, id, key) => {
      db.update(diningTable).set({ nameKey: key }).where(eq(diningTable.tableId, id)).run();
    },
  },
  category: {
    read: (db) =>
      db
        .select({
          id: category.categoryId,
          name: category.name,
          key: category.nameKey,
          archived: category.archived,
        })
        .from(category)
        .all(),
    write: (db, id, key) => {
      db.update(category).set({ nameKey: key }).where(eq(category.categoryId, id)).run();
    },
  },
  dish: {
    read: (db) =>
      db
        .select({ id: dish.dishId, name: dish.name, key: dish.nameKey, archived: dish.archived })
        .from(dish)
        .all(),
    write: (db, id, key) => {
      db.update(dish).set({ nameKey: key }).where(eq(dish.dishId, id)).run();
    },
  },
  ingredient: {
    read: (db) =>
      db
        .select({ id: ingredient.ingredientId, name: ingredient.name, key: ingredient.nameKey })
        .from(ingredient)
        .all()
        .map((r) => ({ ...r, archived: false })),
    write: (db, id, key) => {
      db.update(ingredient).set({ nameKey: key }).where(eq(ingredient.ingredientId, id)).run();
    },
  },
};

const ALL: NameKeyEntity[] = ["table", "category", "dish", "ingredient"];
const SQL_TABLE = {
  table: "dining_table",
  category: "category",
  dish: "dish",
  ingredient: "ingredient",
} as const satisfies Record<NameKeyEntity, string>;

/**
 * Independent, idempotent step (reliability-design.md section 6): gives every table, category, dish and
 * ingredient the full `name_key` (NFC, Vietnamese lower-case). It does not depend on the migration having just
 * run, so an earlier failure is retried on every `db:migrate` and every server start.
 *
 * - Two active rows of one entity with the same full key: change NOTHING (in any entity) and report the names.
 * - Otherwise one transaction, two phases (a temporary key `\u0000<id>`, then the final key), so the unique
 *   indexes never see two equal keys half-way through.
 * - Every key already correct: no write at all.
 *
 * `only` limits the work to some entities (the U2 wrapper `ensureTableKeys` passes `["table"]`).
 */
export function ensureNameKeys(
  database: AppDatabase,
  only: readonly NameKeyEntity[] = ALL,
): EnsureNameKeysResult {
  return database.writeTx(({ db }) => {
    const plans = only.map((entity) => {
      const rows = ENTITIES[entity].read(db).map((r) => ({ ...r, wanted: nameKey(r.name) }));
      return { entity, rows };
    });

    const duplicates: EnsureNameKeysResult["duplicates"] = [];
    for (const { entity, rows } of plans) {
      const groups = new Map<string, string[]>();
      for (const r of rows) {
        if (r.archived) continue;
        groups.set(r.wanted, [...(groups.get(r.wanted) ?? []), r.name]);
      }
      for (const [key, names] of groups) if (names.length > 1) duplicates.push({ entity, key, names });
    }
    if (duplicates.length > 0) return { updated: 0, byEntity: {}, duplicates };

    let updated = 0;
    const byEntity: EnsureNameKeysResult["byEntity"] = {};
    for (const { entity, rows } of plans) {
      const stale = rows.filter((r) => r.key !== r.wanted);
      for (const r of stale) ENTITIES[entity].write(db, r.id, `\u0000${r.id}`);
      for (const r of stale) ENTITIES[entity].write(db, r.id, r.wanted);
      updated += stale.length;
      if (stale.length > 0) byEntity[SQL_TABLE[entity]] = stale.length;
    }
    return { updated, byEntity, duplicates: [] };
  });
}

/** U2 name: only the tables, and the U2 result shape. */
export function ensureTableKeys(database: AppDatabase): EnsureTableKeysResult {
  const result = ensureNameKeys(database, ["table"]);
  return {
    updated: result.updated,
    duplicates: result.duplicates.map(({ key, names }) => ({ key, names })),
  };
}
