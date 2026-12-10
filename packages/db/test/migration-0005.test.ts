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

describe("migration 0005 (item_progress cooking_started_at, ready_at)", () => {
  test("FR7.2 both columns exist after migrate, are text and may be null", () => {
    const dir = mkdtempSync(join(tmpdir(), "k-stamps-mig-"));
    dirs.push(dir);
    const db = openDatabase(join(dir, "app.db"), { migrate: true });
    dbs.push(db);
    const cols = db.sqlite.query("PRAGMA table_info(item_progress)").all() as {
      name: string;
      type: string;
      notnull: number;
    }[];
    for (const name of ["cooking_started_at", "ready_at"]) {
      const col = cols.find((c) => c.name === name);
      expect(col).toMatchObject({ type: "TEXT", notnull: 0 });
    }
  });
});
