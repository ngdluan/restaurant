import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AppDatabase, ensureNameKeys, openDatabase, pendingMigrations } from "../src/index.ts";
import { createU1Database } from "./u1-db.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A database exactly as U1 left it (first migration only), with menu rows inserted the U1 way (no name_key). */
function u1Database(fill: (db: AppDatabase) => void): AppDatabase {
  const dir = mkdtempSync(join(tmpdir(), "u3-mig-"));
  dirs.push(dir);
  const path = join(dir, "app.db");
  createU1Database(path);
  const db = openDatabase(path);
  dbs.push(db);
  fill(db);
  return db;
}

const names = (db: AppDatabase, sqlTable: string) =>
  (db.sqlite.query(`SELECT name_key AS k FROM ${sqlTable} ORDER BY 1`).all() as { k: string }[]).map(
    (r) => r.k,
  );
const indexNames = (db: AppDatabase, sqlTable: string) =>
  (db.sqlite.query(`PRAGMA index_list(${sqlTable})`).all() as { name: string }[]).map((i) => i.name);

describe("U3 migration 0002", () => {
  test("NFR14.2 on a U1 database it is pending after 0001 (U4 added 0003 after it)", async () => {
    const db = u1Database(() => {});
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

  test("NFR14.16 the keys are filled BEFORE the unique indexes are created, so many old rows do not break it", () => {
    const db = u1Database((d) => {
      d.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c1', ' Mains ', 1)");
      d.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c2', 'Drinks', 2)");
      for (let i = 0; i < 60; i++) {
        d.sqlite.run(
          "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES (?, 'c1', ?, 1000)",
          [`d${i}`, `Dish ${i}`],
        );
        d.sqlite.run("INSERT INTO ingredient (ingredient_id, name) VALUES (?, ?)", [`i${i}`, `Ing ${i}`]);
      }
    });
    // Without the back-fill, the second row would share the default '' key and the index could not be built.
    expect(() => db.migrate()).not.toThrow();
    expect(names(db, "category")).toEqual(["drinks", "mains"]);
    expect(names(db, "dish")).toHaveLength(60);
    expect(new Set(names(db, "dish")).size).toBe(60);
    expect(names(db, "dish")).toContain("dish 7");
    expect(names(db, "ingredient")).toContain("ing 59");
  });

  test("U3 discount_pct is 0 on rows that had none, and the other prices are untouched", () => {
    const db = u1Database((d) => {
      d.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)");
      d.sqlite.run(
        "INSERT INTO dish (dish_id, category_id, name, selling_price, original_price, discount_pct) VALUES ('a', 'c1', 'A', 100, 200, NULL)",
      );
      d.sqlite.run(
        "INSERT INTO dish (dish_id, category_id, name, selling_price, discount_pct) VALUES ('b', 'c1', 'B', 100, 7)",
      );
    });
    db.migrate();
    const rows = db.sqlite
      .query("SELECT dish_id AS id, original_price AS o, discount_pct AS p FROM dish ORDER BY dish_id")
      .all();
    expect(rows).toEqual([
      { id: "a", o: 200, p: 0 },
      { id: "b", o: null, p: 7 }, // a value that was already there is kept
    ]);
  });

  test("U3 the indexes are replaced: ingredient_name_unique goes, the three name_key indexes arrive", () => {
    const db = u1Database(() => {});
    expect(indexNames(db, "ingredient")).toContain("ingredient_name_unique");
    db.migrate();
    expect(indexNames(db, "ingredient")).not.toContain("ingredient_name_unique");
    expect(indexNames(db, "ingredient")).toContain("ingredient_name_key");
    expect(indexNames(db, "category")).toContain("category_active_name_key");
    expect(indexNames(db, "dish")).toContain("dish_active_name_key");
  });

  test("NFR14.11 the migrated keys are the ASCII approximation; ensureNameKeys then completes them", () => {
    const db = u1Database((d) => {
      d.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)");
      d.sqlite.run(
        "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'ĐẶC BIỆT', 1)",
      );
    });
    db.migrate();
    expect(names(db, "dish")).toEqual(["ĐẶc biỆt"]); // SQL lower() only reaches the ASCII letters
    expect(ensureNameKeys(db).updated).toBe(1);
    expect(names(db, "dish")).toEqual(["đặc biệt"]);
  });

  test("U3 two dishes with the same name where one is archived survive the migration", () => {
    const db = u1Database((d) => {
      d.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)");
      d.sqlite.run(
        "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('a', 'c1', 'Pho', 1)",
      );
      d.sqlite.run(
        "INSERT INTO dish (dish_id, category_id, name, selling_price, archived) VALUES ('b', 'c1', 'Pho', 1, 1)",
      );
    });
    expect(() => db.migrate()).not.toThrow();
    expect(names(db, "dish")).toEqual(["pho", "pho"]);
  });
});
