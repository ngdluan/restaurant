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

describe("migration 0004 (kitchen_board_access)", () => {
  test("FR4.2 the table exists after migrate with role as primary key, allowed and updated_at", () => {
    const dir = mkdtempSync(join(tmpdir(), "k-access-mig-"));
    dirs.push(dir);
    const db = openDatabase(join(dir, "app.db"), { migrate: true });
    dbs.push(db);
    const cols = db.sqlite.query("PRAGMA table_info(kitchen_board_access)").all() as {
      name: string;
      pk: number;
      notnull: number;
    }[];
    expect(cols.map((c) => c.name).sort()).toEqual(["allowed", "role", "updated_at"]);
    expect(cols.find((c) => c.name === "role")?.pk).toBe(1);
    expect(db.sqlite.query("SELECT count(*) AS n FROM kitchen_board_access").get()).toEqual({ n: 0 });
  });
});
