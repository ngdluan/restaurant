import type { Actor } from "@app/contracts";
import type { AppDatabase } from "@app/db";
import { nameKey, schema, tableNameKey } from "@app/db";
import { and, eq } from "drizzle-orm";
import { type Clock, systemClock } from "../clock.ts";
import { createCore } from "../index.ts";
import { isStaffRole } from "../staff-access/index.ts";
import { SEED_DISHES, SEED_TABLES } from "./data.ts";

export class SampleOrdersError extends Error {}

export interface SampleOrdersReport {
  /** False when the sample was already there (or the table is in use): nothing was written. */
  created: boolean;
  sessionLabel: string | null;
  cartLines: number;
  pendingCancelRequests: number;
  /** The one unused invite code (valid 15 minutes); null when nothing was created. */
  unusedJoinCode: string | null;
}

/**
 * Opt-in demo sample (`bun run seed -- --sample-orders`). TEST DATA ONLY. On the first demo table it opens one
 * session with: two guest devices, a shared cart with three lines (two added by device 1, one by device 2),
 * one placed order whose item is Cooking with a pending cancel request, and one unused invite code.
 * Idempotent: if that table already has an open session (the sample or anything else) it writes nothing.
 * Requires `runSeed` first (accounts, tables, dishes).
 */
export function runSampleOrders(database: AppDatabase, clock: Clock = systemClock): SampleOrdersReport {
  const core = createCore({ database, clock });
  const tableName = SEED_TABLES[0]?.name ?? "1";
  const db = database.db;

  const table = db
    .select()
    .from(schema.diningTable)
    .where(
      and(eq(schema.diningTable.nameKey, tableNameKey(tableName)), eq(schema.diningTable.archived, false)),
    )
    .get();
  if (!table) throw new SampleOrdersError(`Table ${tableName} not found; run "bun run seed" first`);
  const alreadyOpen = db
    .select()
    .from(schema.tableSession)
    .where(and(eq(schema.tableSession.tableId, table.tableId), eq(schema.tableSession.status, "open")))
    .get();
  if (alreadyOpen)
    return {
      created: false,
      sessionLabel: null,
      cartLines: 0,
      pendingCancelRequests: 0,
      unusedJoinCode: null,
    };

  const staff = (username: string): Actor => {
    const row = db.select().from(schema.staffAccount).where(eq(schema.staffAccount.username, username)).get();
    if (!row || !isStaffRole(row.role))
      throw new SampleOrdersError(`Account ${username} not found; run "bun run seed" first`);
    return { kind: "staff", id: row.staffAccountId, role: row.role, displayName: row.displayName };
  };
  const manager = staff("manager");
  const kitchen = staff("kitchen");
  const dishId = (index: number): string => {
    const seed = SEED_DISHES[index];
    const row = seed
      ? db
          .select()
          .from(schema.dish)
          .where(and(eq(schema.dish.nameKey, nameKey(seed.name)), eq(schema.dish.archived, false)))
          .get()
      : undefined;
    if (!row) throw new SampleOrdersError(`Dish #${index} not found; run "bun run seed" first`);
    return row.dishId;
  };

  // One transaction: the sample is all or nothing.
  return database.writeTx((tx): SampleOrdersReport => {
    const opened = core.tableSessions.openSession(tx, manager, table.tableId);
    const sessionId = opened.session.sessionId;
    const asDevice = (guestDeviceId: string): Actor => ({
      kind: "device",
      id: guestDeviceId,
      role: "Guest",
      sessionId,
    });
    const first = asDevice(core.tableSessions.join(tx, opened.joinCode.code, undefined, false).guestDeviceId);
    const secondCode = core.tableSessions.createJoinCode(tx, manager, sessionId);
    const second = asDevice(core.tableSessions.join(tx, secondCode.code, undefined, false).guestDeviceId);
    const unused = core.tableSessions.createJoinCode(tx, manager, sessionId);

    // An order that is already Cooking, with a pending cancel request from device 1.
    core.sharedCart.addLine(tx, first, sessionId, { dishId: dishId(0), quantity: 1 });
    const cartVersion = core.sharedCart.getCart(tx.db, sessionId).version;
    const placed = core.sharedCart.submit(tx, first, sessionId, crypto.randomUUID(), cartVersion);
    const item = placed.items[0];
    if (!item) throw new SampleOrdersError("sample order has no items");
    const cooking = core.kitchen.advance(tx, kitchen, item.orderItemId, {
      expectedStatus: item.status,
      version: item.version,
    });
    core.kitchen.requestCancel(tx, first, cooking.orderItemId, {
      expectedStatus: "Cooking",
      version: cooking.version,
      note: "Sample: changed my mind",
    });

    // Three lines still in the shared cart: two from device 1, one from device 2.
    core.sharedCart.addLine(tx, first, sessionId, { dishId: dishId(2), quantity: 2 });
    core.sharedCart.addLine(tx, first, sessionId, { dishId: dishId(4), quantity: 1, note: "no chili" });
    core.sharedCart.addLine(tx, second, sessionId, { dishId: dishId(1), quantity: 1 });

    return {
      created: true,
      sessionLabel: opened.session.label,
      cartLines: core.sharedCart.getCart(tx.db, sessionId).lines.length,
      pendingCancelRequests: 1,
      unusedJoinCode: unused.code,
    };
  });
}
