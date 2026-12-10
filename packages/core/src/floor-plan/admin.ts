// FloorPlan administration (U2, screen M7): list, create, edit, delete-or-archive tables (BR13.1-BR13.6).
// Every check and write happens inside the caller's write transaction.
import {
  type Actor,
  type AdminTableView,
  type CreateTableBody,
  type DeleteTableResult,
  DomainError,
  type PatchTableBody,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { diningTable } from "@app/db/schema/floor-plan";
import { and, asc, eq, ne } from "drizzle-orm";
import { assertAdmin } from "../admin-guard.ts";
import { ulid } from "../ids.ts";
import { normalizeTableName } from "./name-key.ts";

type TableRow = typeof diningTable.$inferSelect;

export interface TableActionInfo {
  action: "table.create" | "table.update" | "table.delete" | "table.archive";
  tableId: string;
}

const view = (row: TableRow): AdminTableView => ({
  tableId: row.tableId,
  name: row.name,
  seats: row.seats,
  area: row.area,
  openSessionCount: row.openSessionCount,
});

/** BR13.1 limits; messages are shown under the field. */
function validate(input: { name?: string; seats?: number | null; area?: string | null }): {
  name?: ReturnType<typeof normalizeTableName>;
  area?: string | null;
} {
  const fields: Record<string, string> = {};
  const out: { name?: ReturnType<typeof normalizeTableName>; area?: string | null } = {};
  if (input.name !== undefined) {
    const n = normalizeTableName(input.name);
    if (n.name.length < 1 || n.name.length > 20) fields.name = "Enter 1-20 characters";
    else out.name = n;
  }
  if (
    input.seats !== undefined &&
    input.seats !== null &&
    (!Number.isInteger(input.seats) || input.seats < 1)
  )
    fields.seats = "Enter a whole number, 1 or more";
  if (input.area !== undefined) {
    const area = input.area === null ? "" : input.area.trim();
    if (area.length > 40) fields.area = "Up to 40 characters";
    else out.area = area === "" ? null : area;
  }
  if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });
  return out;
}

function assertNameFree(db: Db, nameKey: string, exceptId?: string): void {
  const clash = db
    .select({ tableId: diningTable.tableId })
    .from(diningTable)
    .where(
      and(
        eq(diningTable.nameKey, nameKey),
        eq(diningTable.archived, false),
        exceptId ? ne(diningTable.tableId, exceptId) : undefined,
      ),
    )
    .get();
  if (clash)
    throw new DomainError("TABLE_NAME_TAKEN", { fields: { name: "A table with this name already exists" } });
}

function activeTable(db: Db, tableId: string): TableRow {
  const row = db.select().from(diningTable).where(eq(diningTable.tableId, tableId)).get();
  if (!row || row.archived) throw new DomainError("NOT_FOUND"); // archived tables cannot be edited (BR13.2, BR13.4)
  return row;
}

/** GET /admin/tables: active tables in natural name order with their open-session count. */
export function listAdminTables(db: Db): AdminTableView[] {
  return db
    .select()
    .from(diningTable)
    .where(eq(diningTable.archived, false))
    .orderBy(asc(diningTable.name))
    .all()
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
    .map(view);
}

export function createTable(
  tx: Tx,
  actor: Actor,
  body: CreateTableBody,
): { table: AdminTableView; info: TableActionInfo } {
  assertAdmin(actor);
  const checked = validate(body);
  const name = checked.name;
  if (!name) throw new DomainError("VALIDATION_FAILED", { fields: { name: "Enter 1-20 characters" } });
  assertNameFree(tx.db, name.nameKey);
  const row: TableRow = {
    tableId: ulid(),
    name: name.name,
    nameKey: name.nameKey,
    seats: body.seats ?? null,
    area: checked.area ?? null,
    archived: false,
    openSessionCount: 0,
    hasSessionHistory: false,
  };
  tx.db.insert(diningTable).values(row).run();
  return { table: view(row), info: { action: "table.create", tableId: row.tableId } };
}

/** BR13.2: rename, seats and area may change at any time (open sessions keep their snapshot name). */
export function patchTable(
  tx: Tx,
  actor: Actor,
  tableId: string,
  body: PatchTableBody,
): { table: AdminTableView; info: TableActionInfo } {
  assertAdmin(actor);
  const row = activeTable(tx.db, tableId);
  const checked = validate(body);
  const set: Partial<TableRow> = {};
  if (checked.name) {
    assertNameFree(tx.db, checked.name.nameKey, tableId);
    set.name = checked.name.name;
    set.nameKey = checked.name.nameKey;
  }
  if (body.seats !== undefined) set.seats = body.seats;
  if (checked.area !== undefined) set.area = checked.area;
  if (Object.keys(set).length > 0)
    tx.db.update(diningTable).set(set).where(eq(diningTable.tableId, tableId)).run();
  return { table: view({ ...row, ...set }), info: { action: "table.update", tableId } };
}

/** BR13.3: open sessions block; history archives; a table never used is deleted for real. */
export function deleteTable(
  tx: Tx,
  actor: Actor,
  tableId: string,
): { result: DeleteTableResult; info: TableActionInfo } {
  assertAdmin(actor);
  const row = activeTable(tx.db, tableId);
  if (row.openSessionCount > 0)
    throw new DomainError("CONFLICT_IN_USE", undefined, "Close all sessions on this table first");
  if (row.hasSessionHistory) {
    tx.db.update(diningTable).set({ archived: true }).where(eq(diningTable.tableId, tableId)).run();
    return { result: { result: "archived" }, info: { action: "table.archive", tableId } };
  }
  tx.db.delete(diningTable).where(eq(diningTable.tableId, tableId)).run();
  return { result: { result: "deleted" }, info: { action: "table.delete", tableId } };
}
