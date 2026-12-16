import { Database } from "bun:sqlite";
import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { type AppDatabase, MIGRATIONS_DIR, openDatabase } from "../src/index.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const tmp = (prefix: string) => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
};

/** A database as it was before migration 0006 (migrations 0000-0005 only), holding fake menu data. */
function createBeforeDishEdit(path: string): void {
  const scratch = tmp("dish-edit-mig-src-");
  mkdirSync(join(scratch, "meta"), { recursive: true });
  const journal = JSON.parse(readFileSync(resolve(MIGRATIONS_DIR, "meta/_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  const older = journal.entries.filter((e) => !e.tag.startsWith("0006") && !e.tag.startsWith("0007"));
  for (const e of older) cpSync(resolve(MIGRATIONS_DIR, `${e.tag}.sql`), join(scratch, `${e.tag}.sql`));
  writeFileSync(join(scratch, "meta/_journal.json"), JSON.stringify({ ...journal, entries: older }));
  const sqlite = new Database(path, { create: true, strict: true });
  sqlite.run("PRAGMA foreign_keys = ON");
  migrate(drizzle({ client: sqlite }), { migrationsFolder: scratch });
  sqlite.run(
    "INSERT INTO category (category_id, name, name_key, sort_order) VALUES ('c1', 'Noodles', 'noodles', 1)",
  );
  sqlite.run(
    "INSERT INTO ingredient (ingredient_id, name, name_key) VALUES ('i1', 'Beef', 'beef'), ('i2', 'Rice', 'rice')",
  );
  sqlite.run(
    `INSERT INTO dish (dish_id, category_id, name, name_key, selling_price, image_path, ingredient_ids)
     VALUES ('d1', 'c1', 'Pho', 'pho', 65000, 'dish-${"a".repeat(32)}.webp', '["i1","i2","ghost"]'),
            ('d2', 'c1', 'Soup', 'soup', 30000, NULL, '[]')`,
  );
  sqlite.close();
}

describe("migration 0006 (dish_image, dish_ingredient, category/ingredient fields)", () => {
  test("NFR2 FR4.3: old data survives; cover image and ingredients are backfilled, quantity 1, dangling ids skipped", () => {
    const path = join(tmp("dish-edit-mig-"), "app.db");
    createBeforeDishEdit(path);
    const db = openDatabase(path, { migrate: true });
    dbs.push(db);

    const images = db.sqlite.query("SELECT dish_id, image_path, sort_order FROM dish_image").all();
    expect(images).toEqual([{ dish_id: "d1", image_path: `dish-${"a".repeat(32)}.webp`, sort_order: 0 }]);
    const links = db.sqlite
      .query("SELECT dish_id, ingredient_id, quantity FROM dish_ingredient ORDER BY ingredient_id")
      .all();
    expect(links).toEqual([
      { dish_id: "d1", ingredient_id: "i1", quantity: 1 },
      { dish_id: "d1", ingredient_id: "i2", quantity: 1 },
    ]);
    // The old columns are untouched.
    expect(db.sqlite.query("SELECT image_path, ingredient_ids FROM dish WHERE dish_id = 'd1'").get()).toEqual(
      {
        image_path: `dish-${"a".repeat(32)}.webp`,
        ingredient_ids: '["i1","i2","ghost"]',
      },
    );
    // New columns: nullable text on category/ingredient, stock defaults to 0.
    expect(db.sqlite.query("SELECT description, image_path FROM category").get()).toEqual({
      description: null,
      image_path: null,
    });
    expect(
      db.sqlite.query("SELECT image_path, stock_qty FROM ingredient WHERE ingredient_id = 'i1'").get(),
    ).toEqual({
      image_path: null,
      stock_qty: 0,
    });
  });

  test("FR4.3 the composite primary key refuses a second row for the same dish and ingredient", () => {
    const db = openDatabase(":memory:", { migrate: true });
    dbs.push(db);
    db.sqlite.run(
      "INSERT INTO category (category_id, name, name_key, sort_order) VALUES ('c1', 'A', 'a', 1)",
    );
    db.sqlite.run("INSERT INTO ingredient (ingredient_id, name, name_key) VALUES ('i1', 'Beef', 'beef')");
    db.sqlite.run(
      "INSERT INTO dish (dish_id, category_id, name, name_key, selling_price) VALUES ('d1', 'c1', 'Pho', 'pho', 1)",
    );
    db.sqlite.run("INSERT INTO dish_ingredient (dish_id, ingredient_id, quantity) VALUES ('d1', 'i1', 2.5)");
    expect(() =>
      db.sqlite.run("INSERT INTO dish_ingredient (dish_id, ingredient_id, quantity) VALUES ('d1', 'i1', 1)"),
    ).toThrow();
    expect(() =>
      db.sqlite.run(
        "INSERT INTO dish_ingredient (dish_id, ingredient_id, quantity) VALUES ('nope', 'i1', 1)",
      ),
    ).toThrow(); // foreign key
  });
});
