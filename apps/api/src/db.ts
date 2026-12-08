import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";

export function createDatabase(path = ":memory:") {
  const sqlite = new Database(path, { create: true });
  sqlite.exec("PRAGMA foreign_keys = ON");
  const db = drizzle(sqlite);
  migrate(db, {
    migrationsFolder: new URL("../drizzle", import.meta.url).pathname,
  });
  return { sqlite, db };
}
