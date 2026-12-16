import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AppDatabase, openDatabase, pendingMigrations } from "../src/index.ts";
import { createU1Database } from "./u1-db.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function u1Database(): AppDatabase {
  const dir = mkdtempSync(join(tmpdir(), "u4-mig-"));
  dirs.push(dir);
  const path = join(dir, "app.db");
  createU1Database(path);
  const db = openDatabase(path);
  dbs.push(db);
  return db;
}

const columns = (db: AppDatabase) =>
  (db.sqlite.query("PRAGMA table_info(cancel_request)").all() as { name: string; notnull: number }[]).map(
    (c) => ({ name: c.name, notnull: c.notnull }),
  );

describe("U4 migration 0003", () => {
  test("NFR14.2 it is the last pending migration of a U1 database and adds exactly the note column", async () => {
    const db = u1Database();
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
    expect(columns(db).some((c) => c.name === "note")).toBe(false);
    db.migrate();
    expect(await pendingMigrations(db)).toEqual([]);
    expect(columns(db).find((c) => c.name === "note")).toEqual({ name: "note", notnull: 0 }); // nullable
  });

  test("NFR14.17 running the migration twice does not fail and does not change the table", () => {
    const db = u1Database();
    db.migrate();
    const before = columns(db);
    expect(() => db.migrate()).not.toThrow();
    expect(columns(db)).toEqual(before);
  });

  test("BR21.3 the partial unique index keeps one pending request per item, and withdrawn can be stored", () => {
    const db = openDatabase(":memory:", { migrate: true });
    dbs.push(db);
    const s = db.sqlite;
    s.run("PRAGMA foreign_keys = OFF");
    const insert = (id: string, decision: string | null, note: string | null = null) =>
      s.run(
        "INSERT INTO cancel_request (cancel_request_id, order_item_id, requested_by_kind, requested_by_id, requested_at, note, decision) VALUES (?, 'item-1', 'device', 'd1', '2026-12-09T00:00:00.000Z', ?, ?)",
        [id, note, decision],
      );
    insert("r1", "withdrawn", "no longer hungry");
    insert("r2", null);
    expect(() => insert("r3", null)).toThrow(); // second pending request for the same item
    insert("r4", "rejected"); // closed ones are unlimited
    const row = s.query("SELECT note, decision FROM cancel_request WHERE cancel_request_id = 'r1'").get();
    expect(row).toEqual({ note: "no longer hungry", decision: "withdrawn" });
  });

  test("NFR14.17 rows that existed before the migration keep their values and get a null note", () => {
    const db = u1Database();
    db.sqlite.run("PRAGMA foreign_keys = OFF");
    db.sqlite.run(
      "INSERT INTO cancel_request (cancel_request_id, order_item_id, requested_by_kind, requested_by_id, requested_at, decision) VALUES ('old', 'i', 'staff', 's', '2026-12-08T00:00:00.000Z', 'approved')",
    );
    db.migrate();
    expect(
      db.sqlite.query("SELECT decision, note FROM cancel_request WHERE cancel_request_id = 'old'").get(),
    ).toEqual({
      decision: "approved",
      note: null,
    });
  });
});
