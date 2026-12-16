import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AppDatabase, openDatabase } from "../src/index.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("migration 0004 (kitchen_board_access), superseded by 0007", () => {
  test("FR4.2 FR2.3 after all migrations the old table is gone and kitchen.operate holds the four switches", () => {
    const dir = mkdtempSync(join(tmpdir(), "k-access-mig-"));
    dirs.push(dir);
    const db = openDatabase(join(dir, "app.db"), { migrate: true });
    dbs.push(db);
    expect(
      db.sqlite.query("SELECT name FROM sqlite_master WHERE name = 'kitchen_board_access'").get(),
    ).toBeNull();
    const cols = db.sqlite.query("PRAGMA table_info(role_permission)").all() as {
      name: string;
      pk: number;
    }[];
    expect(cols.map((c) => c.name).sort()).toEqual(["granted", "permission", "role", "updated_at"]);
    // A fresh database has every role switched on, as the old default did.
    expect(
      db.sqlite
        .query(
          "SELECT count(*) AS n FROM role_permission WHERE permission = 'kitchen.operate' AND granted = 1",
        )
        .get(),
    ).toEqual({ n: 4 });
  });
});
