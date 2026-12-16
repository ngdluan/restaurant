import type { Actor, OrderItemView } from "@app/contracts";
import type { AppDatabase } from "@app/db";
import { nameKey, schema, tableNameKey } from "@app/db";
import { and, eq } from "drizzle-orm";
import { type Clock, systemClock } from "../clock.ts";
import { createCore } from "../index.ts";
import { isStaffRole } from "../staff-access/index.ts";
import { SEED_DISHES, SEED_TABLES } from "./data.ts";
import { SampleOrdersError } from "./sample-orders.ts";

export interface KitchenSampleReport {
  /** False when the table already had an open session: nothing was written. */
  created: boolean;
  sessionLabel: string | null;
  /** Items per status after the sample ran (Cancelled included). */
  byStatus: Record<string, number>;
  remade: number;
  pendingRequests: number;
  /** Closed requests by decision (approved, rejected, expired). */
  closedRequests: Record<string, number>;
  takeAway: number;
}

/**
 * Opt-in kitchen and waiter sample (`bun run seed -- --sample-orders`, NFR8.15). TEST DATA ONLY. On the SECOND demo
 * table it opens one session whose items cover every case K1 and W1 draw: New, Cooking, Ready, Served, a remade item,
 * a Take away item, one pending cancel request, and requests already Approved, Rejected and expired. It goes through
 * the same domain functions the screens use, so nothing here breaks a rule. Idempotent: an open session on that table
 * means nothing is written. Needs `runSeed` first.
 */
export function runKitchenSample(database: AppDatabase, clock: Clock = systemClock): KitchenSampleReport {
  const core = createCore({ database, clock });
  const tableName = SEED_TABLES[1]?.name ?? "2";
  const db = database.db;
  const table = db
    .select()
    .from(schema.diningTable)
    .where(
      and(eq(schema.diningTable.nameKey, tableNameKey(tableName)), eq(schema.diningTable.archived, false)),
    )
    .get();
  if (!table) throw new SampleOrdersError(`Table ${tableName} not found; run "bun run seed" first`);
  const open = db
    .select()
    .from(schema.tableSession)
    .where(and(eq(schema.tableSession.tableId, table.tableId), eq(schema.tableSession.status, "open")))
    .get();
  if (open)
    return {
      created: false,
      sessionLabel: null,
      byStatus: {},
      remade: 0,
      pendingRequests: 0,
      closedRequests: {},
      takeAway: 0,
    };

  const staff = (username: string): Actor => {
    const row = db.select().from(schema.staffAccount).where(eq(schema.staffAccount.username, username)).get();
    if (!row || !isStaffRole(row.role))
      throw new SampleOrdersError(`Account ${username} not found; run "bun run seed" first`);
    return { kind: "staff", id: row.staffAccountId, role: row.role, displayName: row.displayName };
  };
  const manager = staff("manager");
  const kitchen = staff("kitchen");
  const waiter = staff("waiter");
  const dishId = (index: number): string => {
    const seed = SEED_DISHES[index % SEED_DISHES.length];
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

  return database.writeTx((tx): KitchenSampleReport => {
    const opened = core.tableSessions.openSession(tx, manager, table.tableId);
    const sessionId = opened.session.sessionId;
    const guest: Actor = {
      kind: "device",
      id: core.tableSessions.join(tx, opened.joinCode.code, undefined, false).guestDeviceId,
      role: "Guest",
      sessionId,
    };
    const order = (dishes: number[], by: Actor = guest): OrderItemView[] => {
      for (const d of dishes) core.sharedCart.addLine(tx, by, sessionId, { dishId: dishId(d), quantity: 1 });
      const version = core.sharedCart.getCart(tx.db, sessionId).version;
      return core.sharedCart.submit(tx, by, sessionId, crypto.randomUUID(), version).items;
    };
    const cmd = (i: OrderItemView) => ({ expectedStatus: i.status, version: i.version });
    const step = (actor: Actor, i: OrderItemView) => core.kitchen.advance(tx, actor, i.orderItemId, cmd(i));
    const ask = (i: OrderItemView, note: string) =>
      core.kitchen.requestCancel(tx, guest, i.orderItemId, { ...cmd(i), note });

    // Order 1 (placed for the guest by the Waiter, AC5.1.2): one item in each of the four statuses.
    const [, b, c, d] = order([0, 1, 2, 3], waiter); // the first stays New
    if (!b || !c || !d) throw new SampleOrdersError("sample order 1 is incomplete");
    step(kitchen, b); // Cooking
    step(kitchen, step(kitchen, c)); // Ready
    step(waiter, step(kitchen, step(kitchen, d))); // Served

    // Order 2: a remade item (Served -> Cooking, remakeCount 1) and a Take away item that is already Ready.
    const [e, f] = order([4, 5]);
    if (!e || !f) throw new SampleOrdersError("sample order 2 is incomplete");
    const eServed = step(waiter, step(kitchen, step(kitchen, e)));
    core.kitchen.remake(tx, waiter, eServed.orderItemId, cmd(eServed));
    const fReady = step(kitchen, step(kitchen, f));
    // U6 sets this flag at checkout; the sample sets it directly so K1 can show the TAKE AWAY mark.
    tx.db
      .update(schema.itemProgress)
      .set({ takeAway: true })
      .where(eq(schema.itemProgress.orderItemId, fReady.orderItemId))
      .run();

    // Order 3: four Cooking items with a request each: one pending, one Approved, one Rejected, one expired.
    const [g, h, i, j] = order([0, 1, 2, 3]).map((item) => step(kitchen, item));
    if (!g || !h || !i || !j) throw new SampleOrdersError("sample order 3 is incomplete");
    ask(g, "Sample: pending");
    const toApprove = ask(h, "Sample: to approve");
    const toReject = ask(i, "Sample: to reject");
    ask(j, "Sample: to expire");
    core.kitchen.decideCancel(tx, kitchen, toApprove.cancelRequestId, {
      decision: "approved",
      version: h.version,
    });
    core.kitchen.decideCancel(tx, kitchen, toReject.cancelRequestId, {
      decision: "rejected",
      version: i.version,
    });
    // Serving a Ready item with a pending request expires the request (BR21.9).
    step(waiter, step(kitchen, j));

    const items = core.kitchen.listSessionItems(tx.db, sessionId);
    const byStatus: Record<string, number> = {};
    for (const row of items) byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    const closed: Record<string, number> = {};
    for (const r of tx.db.select().from(schema.cancelRequest).all())
      if (r.decision) closed[r.decision] = (closed[r.decision] ?? 0) + 1;
    return {
      created: true,
      sessionLabel: opened.session.label,
      byStatus,
      remade: items.filter((row) => row.remakeCount > 0).length,
      pendingRequests: items.filter((row) => row.cancelRequested).length,
      closedRequests: closed,
      takeAway: items.filter((row) => row.takeAway).length,
    };
  });
}
