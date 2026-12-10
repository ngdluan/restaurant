import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { DomainEvent } from "@app/contracts";
import { type BunSQLiteDatabase, drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import * as schema from "./schema/index.ts";

export {
  type EnsureNameKeysResult,
  type EnsureTableKeysResult,
  ensureNameKeys,
  ensureTableKeys,
  type NameKeyEntity,
} from "./ensure-name-keys.ts";
export { displayName, nameKey, tableDisplayName, tableNameKey } from "./name-key.ts";
export {
  type DuplicateNames,
  type DuplicateTableNames,
  findDuplicateNames,
  findDuplicateTableNames,
} from "./pre-migration-check.ts";
export { schema };

export type Db = BunSQLiteDatabase<typeof schema>;

/**
 * Transaction handle passed between blocks (C10 `Tx`). Bodies are synchronous (NFR8.4):
 * `bun:sqlite` transactions commit when the callback returns.
 * Blocks register events into `events`; they are published only after the OUTERMOST commit (BR7.1).
 * U2: `afterCommit` holds side effects (deleting a replaced logo file) that run only once the outermost
 * transaction has committed; they are dropped on rollback and must not throw.
 */
export interface Tx {
  readonly db: Db;
  readonly events: DomainEvent[];
  readonly afterCommit: (() => void)[];
}

export type EventSink = (events: DomainEvent[]) => void;
/** Called (and never allowed to throw out of `writeTx`) when the sink throws after a commit. */
export type EventSinkErrorHandler = (error: unknown, events: DomainEvent[]) => void;

export const MIGRATIONS_DIR = resolve(import.meta.dir, "../drizzle");

export interface OpenOptions {
  /** Run drizzle migrations after opening (tests, server start). */
  migrate?: boolean;
}

export class AppDatabase {
  readonly sqlite: Database;
  readonly db: Db;
  private sink: EventSink | null = null;
  private sinkError: EventSinkErrorHandler | null = null;

  constructor(path: string, options: OpenOptions = {}) {
    if (path !== ":memory:") mkdirSync(dirname(resolve(path)), { recursive: true });
    this.sqlite = new Database(path, { create: true, strict: true });
    // Durability and safety pragmas (NFR14.1, NFR5.1, NFR8.4).
    this.sqlite.run("PRAGMA journal_mode = WAL");
    this.sqlite.run("PRAGMA synchronous = FULL");
    this.sqlite.run("PRAGMA foreign_keys = ON");
    this.sqlite.run("PRAGMA busy_timeout = 5000");
    this.db = drizzle({ client: this.sqlite, schema });
    if (options.migrate) this.migrate();
  }

  migrate(): void {
    migrate(this.db, { migrationsFolder: MIGRATIONS_DIR });
  }

  /**
   * Where committed events go (Realtime bus). `onError` hears about a sink that throws: after a commit the change
   * is already durable, so `writeTx` never lets the failure reach the caller (it would turn a done operation
   * into a 500). `setEventSink(null)` clears the handler too.
   */
  setEventSink(sink: EventSink | null, onError?: EventSinkErrorHandler): void {
    this.sink = sink;
    this.sinkError = sink ? (onError ?? null) : null;
  }

  /**
   * Outermost write transaction with BEGIN IMMEDIATE. `fn` must be synchronous (no await).
   * Events registered in `tx.events` are handed to the sink after commit; dropped on rollback.
   */
  writeTx<T>(fn: (tx: Tx) => T): T {
    if (this.sqlite.inTransaction) {
      throw new Error("writeTx called inside a transaction; pass the existing tx instead");
    }
    const tx: Tx = { db: this.db, events: [], afterCommit: [] };
    const result = this.sqlite
      .transaction(() => {
        const value = fn(tx);
        if (value instanceof Promise) throw new Error("writeTx body must be synchronous");
        return value;
      })
      .immediate();
    try {
      if (tx.events.length > 0 && this.sink) {
        const events = tx.events.splice(0);
        try {
          this.sink(events);
        } catch (error) {
          // The commit is done: a failing bus must not fail the request. The handler records the failure.
          try {
            this.sinkError?.(error, events);
          } catch {
            // the handler must not throw either
          }
        }
      }
    } finally {
      // Side effects after the commit (deleting a replaced file) run even when the sink misbehaved.
      for (const run of tx.afterCommit.splice(0)) {
        try {
          run();
        } catch {
          // A cleanup after a successful commit must never turn the request into a failure.
        }
      }
    }
    return result;
  }

  /**
   * Nested savepoint inside `tx`. On throw, rolls back to the savepoint AND drops the events
   * registered inside it, then rethrows (idempotency R-09).
   */
  savepoint<T>(tx: Tx, fn: (tx: Tx) => T): T {
    if (!this.sqlite.inTransaction) throw new Error("savepoint requires an open transaction");
    const mark = tx.events.length;
    const afterMark = tx.afterCommit.length;
    try {
      // bun:sqlite turns a nested transaction() call into SAVEPOINT / RELEASE / ROLLBACK TO.
      return this.sqlite.transaction(() => fn(tx))();
    } catch (error) {
      tx.events.length = mark;
      tx.afterCommit.length = afterMark;
      throw error;
    }
  }

  /** Consistent read (one deferred transaction) for snapshots (BR7.3). */
  readTx<T>(fn: (db: Db) => T): T {
    if (this.sqlite.inTransaction) return fn(this.db);
    return this.sqlite.transaction(() => fn(this.db)).deferred();
  }

  ping(): boolean {
    const row = this.sqlite.query("SELECT 1 AS ok").get() as { ok: number } | null;
    return row?.ok === 1;
  }

  close(): void {
    this.sqlite.close();
  }
}

export function openDatabase(path: string, options: OpenOptions = {}): AppDatabase {
  return new AppDatabase(path, options);
}

/** Pending migrations (by tag) compared with the journal, used by `db:migrate` to decide on a backup. */
export async function pendingMigrations(database: AppDatabase): Promise<string[]> {
  const journal = (await Bun.file(resolve(MIGRATIONS_DIR, "meta/_journal.json")).json()) as {
    entries: { tag: string; when: number }[];
  };
  const hasTable = database.sqlite
    .query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
    .get();
  if (!hasTable) return journal.entries.map((e) => e.tag);
  const applied = database.sqlite.query("SELECT created_at AS createdAt FROM __drizzle_migrations").all() as {
    createdAt: number;
  }[];
  const appliedWhen = new Set(applied.map((a) => Number(a.createdAt)));
  return journal.entries.filter((e) => !appliedWhen.has(e.when)).map((e) => e.tag);
}
