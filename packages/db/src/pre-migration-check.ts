import type { Database } from "bun:sqlite";

export interface DuplicateNames {
  /** Which kind of row: the table the duplicates were found in. */
  entity: "table" | "category" | "dish" | "ingredient";
  key: string;
  names: string[];
}

export interface DuplicateTableNames {
  key: string;
  names: string[];
}

/** SQL table behind each entity, and whether rows can be archived (archived rows never collide). */
const SOURCES = [
  { entity: "table", sqlTable: "dining_table", archivable: true },
  { entity: "category", sqlTable: "category", archivable: true },
  { entity: "dish", sqlTable: "dish", archivable: true },
  { entity: "ingredient", sqlTable: "ingredient", archivable: false },
] as const;

/**
 * Before a migration creates a unique index on `name_key` (NFR14.7, NFR14.16): rows whose names are the same
 * after `lower(trim(name))` (the SQL approximation the migration itself uses) among the rows that count for the
 * index, in tables, categories, dishes and ingredients. A SQL table that does not exist yet (a brand-new
 * database) is skipped. Never changes anything.
 */
export function findDuplicateNames(raw: Database): DuplicateNames[] {
  const out: DuplicateNames[] = [];
  for (const { entity, sqlTable, archivable } of SOURCES) {
    const exists = raw
      .query("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(sqlTable);
    if (!exists) continue;
    const where = archivable ? "WHERE archived = 0" : "";
    const rows = raw
      .query(
        `SELECT lower(trim(name)) AS key, group_concat(name, char(31)) AS names FROM ${sqlTable} ${where} GROUP BY key HAVING count(*) > 1 ORDER BY key`,
      )
      .all() as { key: string; names: string }[];
    for (const r of rows) out.push({ entity, key: r.key, names: r.names.split("\u001f").sort() });
  }
  return out;
}

/** U2 name: only the tables, the U2 result shape. */
export function findDuplicateTableNames(raw: Database): DuplicateTableNames[] {
  return findDuplicateNames(raw)
    .filter((d) => d.entity === "table")
    .map(({ key, names }) => ({ key, names }));
}
