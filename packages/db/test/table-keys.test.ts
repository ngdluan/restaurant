import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type AppDatabase,
  ensureTableKeys,
  findDuplicateTableNames,
  openDatabase,
  pendingMigrations,
  schema,
  tableNameKey,
} from "../src/index.ts";
import { createU1Database } from "./u1-db.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

function tempDb(): string {
  const dir = mkdtempSync(join(tmpdir(), "u2-keys-"));
  dirs.push(dir);
  return join(dir, "app.db");
}

function open(path: string, migrate = false): AppDatabase {
  const db = openDatabase(path, { migrate });
  dbs.push(db);
  return db;
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const keys = (db: AppDatabase) =>
  db.sqlite.query("SELECT name, name_key AS nameKey FROM dining_table ORDER BY table_id").all() as {
    name: string;
    nameKey: string;
  }[];

describe("U2 migration and table name keys", () => {
  test("NFR14.7 the migration fills name_key for existing tables and replaces the unique index", () => {
    const path = tempDb();
    createU1Database(path, ["Bàn 1", "  VIP 2 "]);
    const db = open(path);
    db.migrate();
    expect(keys(db)).toEqual([
      { name: "Bàn 1", nameKey: "bàn 1" },
      { name: "  VIP 2 ", nameKey: "vip 2" },
    ]);
    const indexes = db.sqlite.query("PRAGMA index_list(dining_table)").all() as { name: string }[];
    expect(indexes.map((i) => i.name)).toContain("dining_table_active_name_key");
    expect(indexes.map((i) => i.name)).not.toContain("dining_table_active_name");
    const shop = db.sqlite.query("PRAGMA table_info(shop_settings)").all() as { name: string }[];
    expect(shop.map((c) => c.name)).toEqual(expect.arrayContaining(["logo_mime", "logo_version"]));
  });

  test("BR13.1 the unique index rejects two active tables with the same key but allows an archived twin", () => {
    const db = open(":memory:", true);
    const insert = (id: string, name: string, archived = false) =>
      db.writeTx(({ db: d }) =>
        d
          .insert(schema.diningTable)
          .values({ tableId: id, name, nameKey: tableNameKey(name), archived })
          .run(),
      );
    insert("a", "Bàn 7");
    expect(() => insert("b", "BÀN 7")).toThrow();
    insert("c", "Old", true);
    insert("d", "OLD");
    expect(() => insert("e", "old")).toThrow();
  });

  test("NFR14.7 findDuplicateTableNames reports the names, ignores archived tables and a database without the table", () => {
    const path = tempDb();
    createU1Database(path, ["Patio 1", " patio 1", "Patio 2"]);
    const db = open(path);
    db.sqlite.run("INSERT INTO dining_table (table_id, name, archived) VALUES ('X', 'PATIO 2', 1)");
    expect(findDuplicateTableNames(db.sqlite)).toEqual([{ key: "patio 1", names: [" patio 1", "Patio 1"] }]);
    const empty = open(":memory:");
    expect(findDuplicateTableNames(empty.sqlite)).toEqual([]);
  });

  test("NFR14.7 ensureTableKeys is a no-op on a new database and on a second run", () => {
    const db = open(":memory:", true);
    expect(ensureTableKeys(db)).toEqual({ updated: 0, duplicates: [] });
    db.writeTx(({ db: d }) =>
      d.insert(schema.diningTable).values({ tableId: "a", name: "Bàn 1", nameKey: "bàn 1" }).run(),
    );
    expect(ensureTableKeys(db)).toEqual({ updated: 0, duplicates: [] });
    expect(ensureTableKeys(db)).toEqual({ updated: 0, duplicates: [] });
  });

  test("NFR14.7 ensureTableKeys applies the full key (NFC, Vietnamese lower-case) after the ASCII migration", () => {
    const path = tempDb();
    // "Bàn 3" typed with a decomposed accent (NFD) and an upper-case Vietnamese letter that SQL lower() skips.
    const decomposed = "Bàn 3";
    createU1Database(path, [decomposed, "ĐÀI 4", "Plain"]);
    const db = open(path);
    db.migrate();
    expect(keys(db)[1]?.nameKey).toBe("ĐÀi 4"); // SQL lower() only reaches ASCII letters
    const result = ensureTableKeys(db);
    expect(result.duplicates).toEqual([]);
    expect(result.updated).toBeGreaterThanOrEqual(2);
    expect(keys(db).map((k) => k.nameKey)).toEqual(["bàn 3", "đài 4", "plain"]);
    expect(ensureTableKeys(db).updated).toBe(0);
  });

  test("NFR14.7 ensureTableKeys changes nothing and reports the names when full keys collide", () => {
    const path = tempDb();
    // Distinct for SQL lower() (ASCII only), equal once Vietnamese lower-casing and NFC are applied.
    createU1Database(path, ["ĐÔNG", "đông"]);
    const db = open(path);
    db.migrate();
    const before = keys(db);
    const result = ensureTableKeys(db);
    expect(result.updated).toBe(0);
    expect(result.duplicates).toEqual([{ key: "đông", names: ["ĐÔNG", "đông"] }]);
    expect(keys(db)).toEqual(before);
  });

  test("NFR14.7 the two-phase update never collides: a swap of keys between two rows succeeds", () => {
    const db = open(":memory:", true);
    db.writeTx(({ db: d }) => {
      d.insert(schema.diningTable).values({ tableId: "a", name: "Alpha", nameKey: "beta" }).run();
      d.insert(schema.diningTable).values({ tableId: "b", name: "Beta", nameKey: "alpha" }).run();
    });
    const result = ensureTableKeys(db);
    expect(result.updated).toBe(2);
    expect(keys(db)).toEqual([
      { name: "Alpha", nameKey: "alpha" },
      { name: "Beta", nameKey: "beta" },
    ]);
  });

  test("U2 and U3 migrations are the pending ones on a U1 database", async () => {
    const path = tempDb();
    createU1Database(path);
    const db = open(path);
    expect(await pendingMigrations(db)).toEqual([
      "0001_u2_staff_shop_floor",
      "0002_u3_menu_catalog",
      "0003_u4_sessions_cart",
      "0004_friendly_vermin",
      "0005_chubby_reaper",
      "0006_lively_lady_vermin",
      "0007_user_permissions",
      "0008_ambiguous_sinister_six",
    ]);
    db.migrate();
    expect(await pendingMigrations(db)).toEqual([]);
  });
});
