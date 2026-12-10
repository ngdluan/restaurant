// bun run db:migrate — NFR14.2: refuse while the server runs; check for duplicate names first (U2 tables, U3
// categories, dishes and ingredients: NFR14.7, NFR14.16); back up with VACUUM INTO only when a migration is
// pending; keep the 10 newest backups; apply the drizzle migrations; then run `ensureNameKeys` EVERY time (also
// when nothing was pending). Outcomes of the key step are one JSON line each: `name_keys.updated`, `name_keys.conflict`.
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  type DuplicateNames,
  ensureNameKeys,
  findDuplicateNames,
  openDatabase,
  pendingMigrations,
} from "@app/db";
import { Logger } from "../apps/server/src/api/logger.ts";
import { databasePath, fail, fileStamp, ROOT, serverIsRunning } from "./lib/env.ts";

export const BACKUP_DIR = resolve(ROOT, "backups");
export const KEEP_BACKUPS = 10;

export function pruneBackups(dir: string = BACKUP_DIR, keep: number = KEEP_BACKUPS): string[] {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir)
    .filter((f) => /^app-.*\.db$/.test(f))
    .sort();
  const removed = files.slice(0, Math.max(0, files.length - keep));
  for (const f of removed) rmSync(join(dir, f));
  return removed;
}

export function describeDuplicates(duplicates: DuplicateNames[]): string {
  return duplicates.map((d) => `${d.entity} ${d.names.map((n) => `"${n}"`).join(" and ")}`).join("; ");
}

/** Two active rows of a table, category, dish or ingredient share a name (ignoring case and edge spaces): NFR14.7. */
export class DuplicateNamesError extends Error {
  constructor(readonly duplicates: DuplicateNames[]) {
    super(
      `these names are duplicates, rename one of each pair and run again: ${describeDuplicates(duplicates)}. ` +
        "This check is approximate (it lowercases ASCII only): names that differ only by accents or non-ASCII case " +
        'such as "Phở" and "PHỞ" are found after the migration, when the keys are filled; rename one and run again.',
    );
    this.name = "DuplicateNamesError";
  }
}

/** U2 name, kept for its callers and tests. */
export const DuplicateTableNamesError = DuplicateNamesError;

/** Where the script's JSON lines go: stdout, like the server (tests pass a Logger with a sink). */
export function scriptLogger(): Logger {
  return new Logger({ level: "info" });
}

function reportConflict(logger: Logger, duplicates: DuplicateNames[]): never {
  // The names are the manager's own operating data, not secrets: the operator needs them to rename (NFR14.16).
  logger.error("name_keys.conflict", {
    duplicates: duplicates.map(({ entity, names }) => ({ entity, names })),
  });
  throw new DuplicateNamesError(duplicates);
}

export async function migrateWithBackup(
  dbPath: string = databasePath(),
  backupDir: string = BACKUP_DIR,
  logger: Logger = scriptLogger(),
): Promise<{ applied: string[]; backup: string | null }> {
  const existed = existsSync(dbPath);
  const database = openDatabase(dbPath);
  try {
    const pending = await pendingMigrations(database);
    if (pending.length === 0) return { applied: [], backup: null };
    // Before any backup or change: the unique indexes of the U2 and U3 migrations fail on duplicate names.
    const duplicates = findDuplicateNames(database.sqlite);
    if (duplicates.length > 0) reportConflict(logger, duplicates);
    let backup: string | null = null;
    if (existed) {
      mkdirSync(backupDir, { recursive: true });
      backup = join(backupDir, `app-${fileStamp()}-before-${pending[0]}.db`);
      // VACUUM INTO gives a consistent copy even with a WAL; it refuses to overwrite (target is always new).
      database.sqlite.run("VACUUM INTO ?", [backup]);
      pruneBackups(backupDir);
    }
    database.migrate();
    return { applied: pending, backup };
  } finally {
    database.close();
  }
}

/** The independent, idempotent key step (reliability-design.md section 6). Throws on duplicate names. */
export function ensureKeys(
  dbPath: string = databasePath(),
  logger: Logger = scriptLogger(),
): { updated: number } {
  const database = openDatabase(dbPath);
  try {
    const result = ensureNameKeys(database);
    if (result.duplicates.length > 0) reportConflict(logger, result.duplicates);
    if (result.updated > 0)
      logger.info("name_keys.updated", { updated: result.updated, byEntity: result.byEntity });
    return { updated: result.updated };
  } finally {
    database.close();
  }
}

/** Migrate (with backup when pending), then always run `ensureNameKeys`. Used by db:migrate and demo. */
export async function migrateAndEnsureKeys(
  dbPath: string = databasePath(),
  backupDir: string = BACKUP_DIR,
  logger: Logger = scriptLogger(),
): Promise<{ applied: string[]; backup: string | null; keysUpdated: number }> {
  const migrated = await migrateWithBackup(dbPath, backupDir, logger);
  const { updated } = ensureKeys(dbPath, logger);
  return { ...migrated, keysUpdated: updated };
}

if (import.meta.main) {
  if (await serverIsRunning()) fail("the server is still running on PORT; stop it (Ctrl+C) before migrating");
  try {
    const { applied, backup } = await migrateAndEnsureKeys();
    if (applied.length === 0) console.log("db:migrate: no pending migrations");
    else console.log(`db:migrate: applied ${applied.join(", ")}${backup ? `; backup ${backup}` : ""}`);
  } catch (error) {
    fail(`migration failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}
