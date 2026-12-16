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

/** A temporary copy of the database as it was before migration 0007, holding fake accounts. Never the real file. */
async function createBeforeUsers(path: string): Promise<{ hash: string }> {
  const scratch = tmp("user-mig-src-");
  mkdirSync(join(scratch, "meta"), { recursive: true });
  const journal = JSON.parse(readFileSync(resolve(MIGRATIONS_DIR, "meta/_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  const older = journal.entries.filter((e) => !e.tag.startsWith("0007"));
  for (const e of older) cpSync(resolve(MIGRATIONS_DIR, `${e.tag}.sql`), join(scratch, `${e.tag}.sql`));
  writeFileSync(join(scratch, "meta/_journal.json"), JSON.stringify({ ...journal, entries: older }));
  const sqlite = new Database(path, { create: true, strict: true });
  sqlite.run("PRAGMA foreign_keys = ON");
  migrate(drizzle({ client: sqlite }), { migrationsFolder: scratch });
  const hash = await Bun.password.hash("old-password-1", { algorithm: "argon2id" });
  sqlite.run(
    `INSERT INTO staff_account (staff_account_id, username, display_name, password_hash, role, status, is_owner, created_at)
     VALUES ('u-owner', 'owner', 'Owner', ?, 'SuperAdmin', 'active', 1, '2026-01-01T00:00:00.000Z'),
            ('u-wait', 'waiter1', 'Waiter One', ?, 'Waiter', 'locked', 0, '2026-01-02T00:00:00.000Z')`,
    [hash, hash],
  );
  sqlite.run(
    `INSERT INTO staff_session (staff_session_id, token_hash, staff_account_id, created_at, expires_at)
     VALUES ('s1', 'hash-1', 'u-wait', '2026-01-03T00:00:00.000Z', '2026-01-03T12:00:00.000Z')`,
  );
  sqlite.run("INSERT INTO dining_table (table_id, name, name_key) VALUES ('t1', 'Table 1', 'table 1')");
  sqlite.run(
    `INSERT INTO table_session (session_id, table_id, table_name_snapshot, label, status, opened_at, opened_by)
     VALUES ('ts1', 't1', 'Table 1', 'A', 'open', '2026-01-04T00:00:00.000Z', 'u-owner')`,
  );
  // Waiter switched OFF on the old kitchen board access; Kitchen has no row (default on).
  sqlite.run(
    "INSERT INTO kitchen_board_access (role, allowed, updated_at) VALUES ('Waiter', 0, '2026-01-05T00:00:00.000Z')",
  );
  sqlite.close();
  return { hash };
}

describe("migration 0007 (user table, role_permission, avatar and identity columns)", () => {
  test("NFR4 FR6.4: old accounts keep id, hash, status, is_owner; sessions and FKs stay valid; old hash still verifies", async () => {
    const path = join(tmp("user-mig-"), "app.db");
    const { hash } = await createBeforeUsers(path);
    const db = openDatabase(path, { migrate: true });
    dbs.push(db);

    expect(db.sqlite.query("SELECT name FROM sqlite_master WHERE name = 'staff_account'").get()).toBeNull();
    const rows = db.sqlite
      .query(
        `SELECT staff_account_id AS id, username, display_name AS name, password_hash AS hash, role, status,
                is_owner AS owner, created_at AS createdAt, email, avatar_source AS src, avatar_url AS url
         FROM user ORDER BY staff_account_id`,
      )
      .all() as { id: string; hash: string; owner: number; status: string; username: string }[];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: "u-owner", username: "owner", owner: 1, status: "active" });
    expect(rows[1]).toMatchObject({ id: "u-wait", username: "waiter1", owner: 0, status: "locked" });
    expect(rows[1]?.hash).toBe(hash);
    expect(await Bun.password.verify("old-password-1", rows[0]?.hash ?? "")).toBe(true);

    // Children still point at the same ids and the foreign keys hold.
    expect(db.sqlite.query("SELECT count(*) AS n FROM staff_session").get()).toEqual({ n: 1 });
    expect(db.sqlite.query("SELECT opened_by AS by FROM table_session").get()).toEqual({ by: "u-owner" });
    expect(db.sqlite.query("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  test("FR6.1 FR6.2 FR6.3: username and hash accept null, email is unique, identity and guest user_id exist", async () => {
    const path = join(tmp("user-mig-"), "app.db");
    await createBeforeUsers(path);
    const db = openDatabase(path, { migrate: true });
    dbs.push(db);
    const run = (sql: string, params: unknown[] = []) => db.sqlite.run(sql, params as never);

    run(
      `INSERT INTO user (staff_account_id, display_name, role, created_at, email)
       VALUES ('c1', 'Customer', 'Customer', '2026-02-01T00:00:00.000Z', 'c@example.test')`,
    );
    expect(() =>
      run(
        `INSERT INTO user (staff_account_id, display_name, role, created_at, email)
         VALUES ('c2', 'Other', 'Customer', '2026-02-01T00:00:00.000Z', 'c@example.test')`,
      ),
    ).toThrow();
    run(
      "INSERT INTO user_identity (user_identity_id, user_id, provider, subject, created_at) VALUES ('i1', 'c1', 'google', 'sub-1', 'x')",
    );
    expect(() =>
      run(
        "INSERT INTO user_identity (user_identity_id, user_id, provider, subject, created_at) VALUES ('i2', 'u-owner', 'google', 'sub-1', 'x')",
      ),
    ).toThrow();
    const cols = db.sqlite.query("PRAGMA table_info(guest_device)").all() as {
      name: string;
      notnull: number;
    }[];
    expect(cols.find((c) => c.name === "user_id")?.notnull).toBe(0);
  });

  test("FR2.3: kitchen_board_access becomes kitchen.operate (Waiter off, missing rows stay on) and the old table is gone", async () => {
    const path = join(tmp("user-mig-"), "app.db");
    await createBeforeUsers(path);
    const db = openDatabase(path, { migrate: true });
    dbs.push(db);

    expect(
      db.sqlite.query("SELECT name FROM sqlite_master WHERE name = 'kitchen_board_access'").get(),
    ).toBeNull();
    const kitchen = db.sqlite
      .query("SELECT role, granted FROM role_permission WHERE permission = 'kitchen.operate' ORDER BY role")
      .all();
    expect(kitchen).toEqual([
      { role: "Kitchen", granted: 1 },
      { role: "Manager", granted: 1 },
      { role: "SuperAdmin", granted: 1 },
      { role: "Waiter", granted: 0 },
    ]);
    // Seeded defaults: Manager everything, Waiter only the availability toggle besides the board.
    expect(
      db.sqlite
        .query(
          "SELECT permission FROM role_permission WHERE role = 'Waiter' AND granted = 1 ORDER BY permission",
        )
        .all(),
    ).toEqual([{ permission: "availability.toggle" }]);
    expect(db.sqlite.query("SELECT count(*) AS n FROM role_permission").get()).toEqual({ n: 36 });
  });
});
