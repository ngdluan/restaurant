// Test helper: a database exactly as U1 left it (only the first migration applied), so the U2 migration and
// `ensureTableKeys` can be exercised on existing data. Fake data only.
import { Database } from "bun:sqlite";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { MIGRATIONS_DIR } from "../src/index.ts";

/** Create `path` with only the first (U1) migration applied; optionally insert tables with these names. */
export function createU1Database(path: string, tableNames: string[] = []): void {
  const scratch = mkdtempSync(join(tmpdir(), "u1-migrations-"));
  try {
    mkdirSync(join(scratch, "meta"), { recursive: true });
    const journal = JSON.parse(readFileSync(resolve(MIGRATIONS_DIR, "meta/_journal.json"), "utf8")) as {
      entries: { tag: string }[];
    };
    const first = journal.entries[0];
    if (!first) throw new Error("no first migration");
    cpSync(resolve(MIGRATIONS_DIR, `${first.tag}.sql`), join(scratch, `${first.tag}.sql`));
    writeFileSync(join(scratch, "meta/_journal.json"), JSON.stringify({ ...journal, entries: [first] }));
    const sqlite = new Database(path, { create: true, strict: true });
    sqlite.run("PRAGMA journal_mode = WAL");
    migrate(drizzle({ client: sqlite }), { migrationsFolder: scratch });
    tableNames.forEach((name, i) => {
      sqlite.run("INSERT INTO dining_table (table_id, name) VALUES (?, ?)", [`T${i}`, name]);
    });
    sqlite.close();
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
