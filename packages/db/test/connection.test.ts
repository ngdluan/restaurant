import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { type AppDatabase, openDatabase, pendingMigrations, schema } from "../src/index.ts";

const dirs: string[] = [];
const dbs: AppDatabase[] = [];

function fileDb(): AppDatabase {
  const dir = mkdtempSync(join(tmpdir(), "u1-db-"));
  dirs.push(dir);
  const db = openDatabase(join(dir, "app.db"), { migrate: true });
  dbs.push(db);
  return db;
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const NOW = "2026-12-08T09:00:00.000Z";

function insertTable(db: AppDatabase, tableId: string) {
  db.writeTx((tx) =>
    tx.db
      .insert(schema.diningTable)
      .values({ tableId, name: `T${tableId}`, nameKey: `t${tableId}` })
      .run(),
  );
}

describe("U1 db connection", () => {
  test("NFR14.1 pragmas are on (WAL, FULL, foreign keys, busy timeout)", () => {
    const db = fileDb();
    const get = (p: string) => Object.values(db.sqlite.query(`PRAGMA ${p}`).get() as object)[0];
    expect(get("journal_mode")).toBe("wal");
    expect(get("synchronous")).toBe(2); // FULL
    expect(get("foreign_keys")).toBe(1);
    expect(get("busy_timeout")).toBe(5000);
  });

  test("writeTx rolls back everything and drops events when the body throws", () => {
    const db = fileDb();
    const published: unknown[] = [];
    db.setEventSink((events) => published.push(...events));
    expect(() =>
      db.writeTx((tx) => {
        tx.db.insert(schema.diningTable).values({ tableId: "t1", name: "1" }).run();
        tx.events.push({
          type: "session.closed",
          channels: ["staff"],
          data: { sessionId: "s", reason: "checkout" },
        });
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(db.db.select().from(schema.diningTable).all()).toHaveLength(0);
    expect(published).toHaveLength(0);
  });

  test("writeTx publishes events only after commit", () => {
    const db = fileDb();
    const published: unknown[] = [];
    db.setEventSink((events) => published.push(...events));
    db.writeTx((tx) => {
      tx.events.push({
        type: "session.closed",
        channels: ["staff"],
        data: { sessionId: "s", reason: "checkout" },
      });
      expect(published).toHaveLength(0);
    });
    expect(published).toHaveLength(1);
  });

  test("nested savepoint rolls back only its own writes and events", () => {
    const db = fileDb();
    const published: { type: string }[] = [];
    db.setEventSink((events) => published.push(...events));
    db.writeTx((tx) => {
      tx.db.insert(schema.diningTable).values({ tableId: "outer", name: "outer", nameKey: "outer" }).run();
      tx.events.push({
        type: "session.opened",
        channels: ["staff"],
        data: { sessionId: "a", tableId: "outer", label: "1-A" },
      });
      expect(() =>
        db.savepoint(tx, (inner) => {
          inner.db
            .insert(schema.diningTable)
            .values({ tableId: "inner", name: "inner", nameKey: "inner" })
            .run();
          inner.events.push({
            type: "session.closed",
            channels: ["staff"],
            data: { sessionId: "a", reason: "checkout" },
          });
          throw new Error("inner failure");
        }),
      ).toThrow("inner failure");
    });
    const ids = db.db
      .select()
      .from(schema.diningTable)
      .all()
      .map((r) => r.tableId);
    expect(ids).toEqual(["outer"]);
    expect(published.map((e) => e.type)).toEqual(["session.opened"]);
  });

  test("foreign keys are enforced", () => {
    const db = fileDb();
    expect(() =>
      db.writeTx((tx) =>
        tx.db
          .insert(schema.tableSession)
          .values({
            sessionId: "s1",
            tableId: "missing-table",
            tableNameSnapshot: "1",
            label: "1-A",
            openedAt: NOW,
            openedBy: "missing-staff",
          })
          .run(),
      ),
    ).toThrow(/FOREIGN KEY/);
  });

  test("IdempotencyRecord primary key rejects a duplicate (actorKind, actorId, method, routeTemplate, key)", () => {
    const db = fileDb();
    const row = {
      actorKind: "staff" as const,
      actorId: "a1",
      method: "POST",
      routeTemplate: "/sessions",
      key: "k1",
      requestHash: "h",
      status: 201,
      responseBody: { ok: true },
      createdAt: NOW,
    };
    db.writeTx((tx) => tx.db.insert(schema.idempotencyRecord).values(row).run());
    expect(() => db.writeTx((tx) => tx.db.insert(schema.idempotencyRecord).values(row).run())).toThrow(
      /UNIQUE|PRIMARY/,
    );
    // Same key for another actor is an independent key.
    db.writeTx((tx) =>
      tx.db
        .insert(schema.idempotencyRecord)
        .values({ ...row, actorId: "a2" })
        .run(),
    );
    expect(db.db.select().from(schema.idempotencyRecord).all()).toHaveLength(2);
  });

  test("partial unique index: one open session label per table, reusable once closed", () => {
    const db = fileDb();
    insertTable(db, "t1");
    db.writeTx((tx) =>
      tx.db
        .insert(schema.staffAccount)
        .values({
          staffAccountId: "m1",
          username: "m",
          displayName: "M",
          passwordHash: "x",
          role: "Manager",
          createdAt: NOW,
        })
        .run(),
    );
    const open = (sessionId: string) =>
      db.writeTx((tx) =>
        tx.db
          .insert(schema.tableSession)
          .values({
            sessionId,
            tableId: "t1",
            tableNameSnapshot: "1",
            label: "1-A",
            openedAt: NOW,
            openedBy: "m1",
          })
          .run(),
      );
    open("s1");
    expect(() => open("s2")).toThrow(/UNIQUE/);
    db.writeTx((tx) =>
      tx.db
        .update(schema.tableSession)
        .set({ status: "closed" })
        .where(eq(schema.tableSession.sessionId, "s1"))
        .run(),
    );
    open("s2");
  });

  test("no pending migrations after migrate()", async () => {
    const db = fileDb();
    expect(await pendingMigrations(db)).toEqual([]);
    expect(db.ping()).toBe(true);
  });
});
