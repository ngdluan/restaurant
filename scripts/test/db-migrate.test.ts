import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "@app/db";
import { Logger } from "../../apps/server/src/api/logger.ts";
import { createU1Database } from "../../packages/db/test/u1-db.ts";
import {
  DuplicateNamesError,
  DuplicateTableNamesError,
  migrateAndEnsureKeys,
  migrateWithBackup,
} from "../db-migrate.ts";

const dirs: string[] = [];
function scratch(): { db: string; backups: string } {
  const dir = mkdtempSync(join(tmpdir(), "u3-migrate-"));
  dirs.push(dir);
  return { db: join(dir, "app.db"), backups: join(dir, "backups") };
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** A logger that keeps its JSON lines, so the tests can read what the operator would see. */
function capture(): { logger: Logger; lines: () => Record<string, unknown>[] } {
  const out: string[] = [];
  return {
    logger: new Logger({ level: "info", sink: (line) => out.push(line) }),
    lines: () => out.map((l) => JSON.parse(l) as Record<string, unknown>),
  };
}

const sql = (path: string, statements: string[]) => {
  const db = openDatabase(path);
  try {
    for (const s of statements) db.sqlite.run(s);
  } finally {
    db.close();
  }
};
const column = (path: string, query: string) => {
  const db = openDatabase(path);
  try {
    return (db.sqlite.query(query).all() as { k: string }[]).map((r) => r.k);
  } finally {
    db.close();
  }
};
const names = (path: string) => column(path, "SELECT name_key AS k FROM dining_table ORDER BY table_id");

const MENU_U1 = [
  "INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)",
  "INSERT INTO category (category_id, name, sort_order) VALUES ('c2', 'mains ', 2)",
];

describe("U3 db:migrate", () => {
  test("NFR14.7 duplicate table names stop before any backup or change", async () => {
    const s = scratch();
    createU1Database(s.db, ["Bàn 1", " bàn 1"]);
    await expect(migrateWithBackup(s.db, s.backups, capture().logger)).rejects.toBeInstanceOf(
      DuplicateTableNamesError,
    );
    expect(existsSync(s.backups)).toBe(false);
    expect(column(s.db, "SELECT name AS k FROM pragma_table_info('dining_table')")).not.toContain("name_key");
  });

  test("NFR14.16 duplicate categories stop before the backup, with a name_keys.conflict line naming them", async () => {
    const s = scratch();
    createU1Database(s.db);
    sql(s.db, MENU_U1);
    const { logger, lines } = capture();
    await expect(migrateWithBackup(s.db, s.backups, logger)).rejects.toBeInstanceOf(DuplicateNamesError);
    expect(existsSync(s.backups)).toBe(false);
    expect(column(s.db, "SELECT name AS k FROM pragma_table_info('category')")).not.toContain("name_key");
    const conflict = lines().find((l) => l.msg === "name_keys.conflict");
    expect(conflict?.level).toBe("error");
    expect(conflict?.duplicates).toEqual([{ entity: "category", names: ["Mains", "mains "] }]);
  });

  test("NFR14.16 duplicate dishes and duplicate ingredients stop before the backup too", async () => {
    for (const rows of [
      [
        MENU_U1[0] ?? "",
        "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'Pho', 1)",
        "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d2', 'c1', 'PHO', 1)",
      ],
      [
        "INSERT INTO ingredient (ingredient_id, name) VALUES ('i1', 'Beef')",
        "INSERT INTO ingredient (ingredient_id, name) VALUES ('i2', 'beef')",
      ],
    ]) {
      const s = scratch();
      createU1Database(s.db);
      sql(s.db, rows);
      await expect(migrateWithBackup(s.db, s.backups, capture().logger)).rejects.toBeInstanceOf(
        DuplicateNamesError,
      );
      expect(existsSync(s.backups)).toBe(false);
    }
  });

  test("NFR14.2 a pending migration is backed up, applied, and the keys are filled", async () => {
    const s = scratch();
    createU1Database(s.db, ["Bàn 1", "VIP"]);
    sql(s.db, [
      "INSERT INTO category (category_id, name, sort_order) VALUES ('c1', 'Mains', 1)",
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'Pho', 1)",
    ]);
    const result = await migrateAndEnsureKeys(s.db, s.backups, capture().logger);
    expect(result.applied).toEqual([
      "0001_u2_staff_shop_floor",
      "0002_u3_menu_catalog",
      "0003_u4_sessions_cart",
      "0004_friendly_vermin",
      "0005_chubby_reaper",
      "0006_lively_lady_vermin",
      "0007_user_permissions",
      "0008_ambiguous_sinister_six",
    ]);
    expect(result.backup).not.toBeNull();
    expect(readdirSync(s.backups)).toHaveLength(1);
    expect(names(s.db)).toEqual(["bàn 1", "vip"]);
    expect(column(s.db, "SELECT name_key AS k FROM dish")).toEqual(["pho"]);
  });

  test("NFR14.7 NFR14.16 with no pending migration ensureNameKeys still runs, repairs keys and logs name_keys.updated", async () => {
    const s = scratch();
    createU1Database(s.db, ["ĐÀI 4"]);
    sql(s.db, [
      MENU_U1[0] ?? "",
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'ĐẶC BIỆT', 1)",
    ]);
    await migrateAndEnsureKeys(s.db, s.backups, capture().logger);
    sql(s.db, ["UPDATE dining_table SET name_key = 'wrong'"]);
    const { logger, lines } = capture();
    const again = await migrateAndEnsureKeys(s.db, s.backups, logger);
    expect(again.applied).toEqual([]);
    expect(again.keysUpdated).toBe(1);
    expect(names(s.db)).toEqual(["đài 4"]);
    const updated = lines().find((l) => l.msg === "name_keys.updated");
    expect(updated).toMatchObject({ level: "info", updated: 1, byEntity: { dining_table: 1 } });
    // a third run has nothing to do and says nothing
    const quiet = capture();
    expect((await migrateAndEnsureKeys(s.db, s.backups, quiet.logger)).keysUpdated).toBe(0);
    expect(quiet.lines()).toEqual([]);
  });

  test("NFR14.7 NFR14.16 colliding full keys make the run fail with the names, log name_keys.conflict, and change nothing", async () => {
    const s = scratch();
    createU1Database(s.db);
    // Distinct for SQL lower() (ASCII only), equal once Vietnamese lower-casing is applied.
    sql(s.db, [
      MENU_U1[0] ?? "",
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d1', 'c1', 'ĐÔNG', 1)",
      "INSERT INTO dish (dish_id, category_id, name, selling_price) VALUES ('d2', 'c1', 'đông', 1)",
    ]);
    const { logger, lines } = capture();
    await expect(migrateAndEnsureKeys(s.db, s.backups, logger)).rejects.toBeInstanceOf(DuplicateNamesError);
    const conflict = lines().find((l) => l.msg === "name_keys.conflict");
    expect(conflict?.duplicates).toEqual([{ entity: "dish", names: ["ĐÔNG", "đông"] }]);
    // the migration itself ran (SQL keys differ), the key step stopped without touching a row
    expect(column(s.db, "SELECT name_key AS k FROM dish ORDER BY dish_id")).toEqual(["ĐÔng", "đông"]);
  });
});
