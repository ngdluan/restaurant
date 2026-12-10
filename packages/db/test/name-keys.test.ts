import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type AppDatabase,
  ensureNameKeys,
  findDuplicateNames,
  nameKey,
  openDatabase,
  schema,
} from "../src/index.ts";
import { createU1Database } from "./u1-db.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

function open(path: string): AppDatabase {
  const db = openDatabase(path);
  dbs.push(db);
  return db;
}

function tempPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "u3-keys-"));
  dirs.push(dir);
  return join(dir, "app.db");
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A database that is fully migrated and has one category to hang dishes on. */
function migrated(): AppDatabase {
  const db = open(":memory:");
  db.migrate();
  db.writeTx(({ db: d }) =>
    d
      .insert(schema.category)
      .values({ categoryId: "c1", name: "Mains", nameKey: "mains", sortOrder: 1 })
      .run(),
  );
  return db;
}

const addDish = (db: AppDatabase, id: string, name: string, key: string, archived = false) =>
  db.writeTx(({ db: d }) =>
    d
      .insert(schema.dish)
      .values({ dishId: id, categoryId: "c1", name, nameKey: key, sellingPrice: 1000, archived })
      .run(),
  );

const dishKeys = (db: AppDatabase) =>
  (db.sqlite.query("SELECT name_key AS k FROM dish ORDER BY dish_id").all() as { k: string }[]).map(
    (r) => r.k,
  );

describe("U3 nameKey", () => {
  test("BR15.2 the key trims, normalises to NFC and lower-cases with the Vietnamese locale", () => {
    expect(nameKey("  Phở Bò  ")).toBe("phở bò");
    expect(nameKey("Phở Bo")).toBe(nameKey("Phở Bo")); // decomposed vs composed
    expect(nameKey("ĐÔNG")).toBe("đông");
    expect(nameKey("PHỞ")).not.toBe(nameKey("PHO"));
  });
});

describe("U3 unique indexes on name_key", () => {
  test("BR15.2 two active dishes cannot share a key, an archived twin can, and the name can be reused", () => {
    const db = migrated();
    addDish(db, "a", "Phở", "phở");
    expect(() => addDish(db, "b", "PHỞ", "phở")).toThrow();
    addDish(db, "c", "Old", "old", true);
    addDish(db, "d", "OLD", "old"); // the archived row does not hold the name
    expect(() => addDish(db, "e", "old", "old")).toThrow();
  });

  test("BR16.1 categories behave the same way", () => {
    const db = migrated();
    const add = (id: string, name: string, archived = false) =>
      db.writeTx(({ db: d }) =>
        d
          .insert(schema.category)
          .values({ categoryId: id, name, nameKey: nameKey(name), sortOrder: 9, archived })
          .run(),
      );
    expect(() => add("x", "MAINS")).toThrow();
    add("y", "Drinks", true);
    add("z", "Drinks");
    expect(() => add("w", "drinks")).toThrow();
  });

  test("BR17.1 ingredients are unique on the key without any archive escape", () => {
    const db = migrated();
    const add = (id: string, name: string) =>
      db.writeTx(({ db: d }) =>
        d
          .insert(schema.ingredient)
          .values({ ingredientId: id, name, nameKey: nameKey(name) })
          .run(),
      );
    add("i1", "Beef");
    expect(() => add("i2", " beef ")).toThrow();
  });
});

describe("U3 ensureNameKeys", () => {
  test("NFR14.11 is a no-op on a new database and on a second run", () => {
    const db = migrated();
    expect(ensureNameKeys(db)).toEqual({ updated: 0, byEntity: {}, duplicates: [] });
    addDish(db, "a", "Bún Chả", "bún chả");
    expect(ensureNameKeys(db)).toEqual({ updated: 0, byEntity: {}, duplicates: [] });
    expect(ensureNameKeys(db)).toEqual({ updated: 0, byEntity: {}, duplicates: [] });
  });

  test("NFR14.11 applies the full key after the ASCII migration, on all four tables, then does nothing", () => {
    const db = migrated();
    // What the SQL migration would have left: lower() only reaches ASCII letters.
    addDish(db, "a", "ĐÀI Món", "Đài Món");
    db.writeTx(({ db: d }) => {
      d.insert(schema.ingredient).values({ ingredientId: "i1", name: "ĐẬU", nameKey: "Đậu" }).run();
      d.insert(schema.diningTable).values({ tableId: "t1", name: "BÀN 1", nameKey: "BÀn 1" }).run();
      d.update(schema.category).set({ nameKey: "MAINS" }).run();
    });
    const result = ensureNameKeys(db);
    expect(result.duplicates).toEqual([]);
    expect(result.updated).toBe(4);
    expect(result.byEntity).toEqual({ dining_table: 1, category: 1, dish: 1, ingredient: 1 });
    expect(dishKeys(db)).toEqual(["đài món"]);
    expect(ensureNameKeys(db).updated).toBe(0);
  });

  test("NFR14.11 two rows that only collide after NFC are reported and NOTHING changes, in any table", () => {
    const db = migrated();
    const composed = "Phở";
    const decomposed = "Phở"; // not the same bytes, so the SQL key (and the unique index) differs
    addDish(db, "a", composed, composed.toLowerCase());
    addDish(db, "b", decomposed, decomposed.toLowerCase());
    db.writeTx(({ db: d }) => d.update(schema.category).set({ nameKey: "stale" }).run());
    const result = ensureNameKeys(db);
    expect(result.updated).toBe(0);
    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.entity).toBe("dish");
    expect(result.duplicates[0]?.names).toHaveLength(2);
    const category = db.sqlite.query("SELECT name_key AS k FROM category").get() as { k: string };
    expect(category.k).toBe("stale"); // the other table was left alone too
  });

  test("NFR14.11 the two-phase update never collides: a swap of keys between two rows succeeds", () => {
    const db = migrated();
    addDish(db, "a", "Alpha", "beta");
    addDish(db, "b", "Beta", "alpha");
    const result = ensureNameKeys(db);
    expect(result.updated).toBe(2);
    expect(dishKeys(db)).toEqual(["alpha", "beta"]);
  });

  test("NFR14.11 an archived duplicate does not stop the run, and `only` limits it to the given tables", () => {
    const db = migrated();
    addDish(db, "a", "Same", "same");
    addDish(db, "b", "SAME", "stale-archived", true);
    db.writeTx(({ db: d }) => d.update(schema.category).set({ nameKey: "STALE" }).run());
    const dishesOnly = ensureNameKeys(db, ["dish"]);
    expect(dishesOnly).toEqual({ updated: 1, byEntity: { dish: 1 }, duplicates: [] }); // only the archived row's key was rewritten
    const category = db.sqlite.query("SELECT name_key AS k FROM category").get() as { k: string };
    expect(category.k).toBe("STALE");
    expect(ensureNameKeys(db).updated).toBe(1);
  });
});

describe("U3 findDuplicateNames on data left by U1", () => {
  test("NFR14.16 reports duplicate dishes that differ only in case, and skips a database without the tables", () => {
    const path = tempPath();
    createU1Database(path);
    const db = open(path);
    db.sqlite.run("INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)");
    db.sqlite.run(
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'Pho', 1)",
    );
    db.sqlite.run(
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d2', 'c1', ' pho', 1)",
    );
    db.sqlite.run(
      "INSERT INTO dish (dish_id, category_id, name, selling_price, archived) VALUES ('d3', 'c1', 'PHO', 1, 1)",
    );
    db.sqlite.run("INSERT INTO ingredient (ingredient_id, name) VALUES ('i1', 'Beef')");
    db.sqlite.run("INSERT INTO ingredient (ingredient_id, name) VALUES ('i2', 'beef')");
    expect(findDuplicateNames(db.sqlite)).toEqual([
      { entity: "dish", key: "pho", names: [" pho", "Pho"] },
      { entity: "ingredient", key: "beef", names: ["Beef", "beef"] },
    ]);
    expect(findDuplicateNames(open(":memory:").sqlite)).toEqual([]);
  });

  test("NFR14.16 the migration itself refuses such data (the index cannot be created), which is why the check runs first", () => {
    const path = tempPath();
    createU1Database(path);
    const db = open(path);
    db.sqlite.run("INSERT INTO ingredient (ingredient_id, name) VALUES ('i1', 'Beef')");
    db.sqlite.run("INSERT INTO ingredient (ingredient_id, name) VALUES ('i2', 'beef')");
    expect(() => db.migrate()).toThrow();
  });
});
