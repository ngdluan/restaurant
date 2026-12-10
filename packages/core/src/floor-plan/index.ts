import { DomainError } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { diningTable } from "@app/db/schema/floor-plan";
import { asc, eq, sql } from "drizzle-orm";

export * from "./admin.ts";
export * from "./name-key.ts";

export interface TableRow {
  tableId: string;
  name: string;
  seats: number | null;
  area: string | null;
  archived: boolean;
  openSessionCount: number;
}

/** FloorPlan: active tables in name order (natural numeric order when names are numbers). */
export function listTables(db: Db): TableRow[] {
  const rows = db
    .select()
    .from(diningTable)
    .where(eq(diningTable.archived, false))
    .orderBy(asc(diningTable.name))
    .all();
  return rows.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

export function getTable(db: Db, tableId: string): TableRow {
  const row = db.select().from(diningTable).where(eq(diningTable.tableId, tableId)).get();
  if (!row) throw new DomainError("NOT_FOUND");
  return row;
}

/** Called by TableSessions inside the open-session tx (BR3.2, ADR-009). */
export function registerSessionOpened(tx: Tx, tableId: string): void {
  tx.db
    .update(diningTable)
    .set({ openSessionCount: sql`${diningTable.openSessionCount} + 1`, hasSessionHistory: true })
    .where(eq(diningTable.tableId, tableId))
    .run();
}

/** Called by TableSessions.closeSession inside the checkout tx (BR8.4). */
export function registerSessionClosed(tx: Tx, tableId: string): void {
  tx.db
    .update(diningTable)
    .set({ openSessionCount: sql`MAX(${diningTable.openSessionCount} - 1, 0)` })
    .where(eq(diningTable.tableId, tableId))
    .run();
}
