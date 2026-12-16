import type { Actor } from "@app/contracts";
import type { AppDatabase } from "@app/db";
import { nameKey, schema } from "@app/db";
import { and, eq, lt } from "drizzle-orm";
import { type Clock, systemClock } from "../clock.ts";
import { createCore } from "../index.ts";
import { isStaffRole } from "../staff-access/index.ts";
import { SEED_DISHES } from "./data.ts";

export class RecommendationsSampleError extends Error {}

export interface RecommendationsSampleReport {
  /** False when the history was already there (or no table was free): nothing was written. */
  created: boolean;
  orders: number;
  items: number;
  /** Orders older than 30 days: they are outside the window of both calculations. */
  outsideWindow: number;
  cancelledItems: number;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * One planned order: placed `daysAgo` days ago with the seed dishes at these indexes (SEED_DISHES). `cancel` is
 * the seed dish index of one item that ends Cancelled. SYNTHETIC DATA ONLY (project.md).
 *
 * What the plan gives (NFR8.17): history that goes back 44 days (two orders outside the 30-day window); the pair
 * 0+1 four times and the pairs 0+2 and 0+8 twice each inside the window (MIN_SUPPORT 2 is met); dishes 3 and 4 with
 * the same total (the alphabetical tie-break); one Cancelled item; dish 11 never ordered (a cart with only that
 * dish has no history, so Best Pick answers).
 */
export const RECOMMENDATION_PLAN: { daysAgo: number; dishes: number[]; cancel?: number }[] = [
  { daysAgo: 44, dishes: [0, 1] },
  { daysAgo: 40, dishes: [0, 1, 2] },
  { daysAgo: 28, dishes: [0, 1] },
  { daysAgo: 25, dishes: [0, 1] },
  { daysAgo: 20, dishes: [0, 1, 8] },
  { daysAgo: 14, dishes: [0, 1] },
  { daysAgo: 9, dishes: [0, 2] },
  { daysAgo: 7, dishes: [0, 2, 8] },
  { daysAgo: 5, dishes: [8, 10] },
  { daysAgo: 3, dishes: [3, 4] },
  { daysAgo: 2, dishes: [3, 4] },
  { daysAgo: 1, dishes: [10, 12] },
  { daysAgo: 1, dishes: [0, 5], cancel: 5 },
];

/**
 * Opt-in demo history (`bun run seed -- --sample-orders`): one closed session on a free table whose orders are
 * spread over 44 days, all Served except one Cancelled item, so "Most Ordered" and "Often ordered together" have
 * something to show. Idempotent: when an order older than 35 days exists it writes nothing. Requires `runSeed` first.
 */
export function runRecommendationsSample(
  database: AppDatabase,
  clock: Clock = systemClock,
): RecommendationsSampleReport {
  const db = database.db;
  const empty: RecommendationsSampleReport = {
    created: false,
    orders: 0,
    items: 0,
    outsideWindow: 0,
    cancelledItems: 0,
  };
  const now = clock.now().getTime();
  const already = db
    .select({ orderId: schema.order.orderId })
    .from(schema.order)
    .where(lt(schema.order.createdAt, new Date(now - 35 * DAY).toISOString()))
    .get();
  if (already) return empty;

  const open = new Set(
    db
      .select({ tableId: schema.tableSession.tableId })
      .from(schema.tableSession)
      .where(eq(schema.tableSession.status, "open"))
      .all()
      .map((r) => r.tableId),
  );
  const table = db
    .select()
    .from(schema.diningTable)
    .where(eq(schema.diningTable.archived, false))
    .all()
    .find((t) => !open.has(t.tableId));
  if (!table) return empty;

  const managerRow = db
    .select()
    .from(schema.staffAccount)
    .where(eq(schema.staffAccount.username, "manager"))
    .get();
  if (!managerRow || !isStaffRole(managerRow.role))
    throw new RecommendationsSampleError('Account manager not found; run "bun run seed" first');
  const manager: Actor = {
    kind: "staff",
    id: managerRow.staffAccountId,
    role: managerRow.role,
    displayName: managerRow.displayName,
  };
  const dishId = (index: number): string => {
    const seed = SEED_DISHES[index];
    const row = seed
      ? db
          .select()
          .from(schema.dish)
          .where(and(eq(schema.dish.nameKey, nameKey(seed.name)), eq(schema.dish.archived, false)))
          .get()
      : undefined;
    if (!row) throw new RecommendationsSampleError(`Dish #${index} not found; run "bun run seed" first`);
    return row.dishId;
  };

  // The core reads the time from this clock, so each order gets its own past instant.
  let at = now - 45 * DAY;
  const core = createCore({ database, clock: { now: () => new Date(at) } });
  return database.writeTx((tx): RecommendationsSampleReport => {
    const sessionId = core.tableSessions.openSession(tx, manager, table.tableId).session.sessionId;
    const report: RecommendationsSampleReport = { ...empty, created: true };
    for (const step of RECOMMENDATION_PLAN) {
      at = now - step.daysAgo * DAY;
      for (const index of step.dishes)
        core.sharedCart.addLine(tx, manager, sessionId, { dishId: dishId(index), quantity: 1 });
      const placed = core.sharedCart.submit(
        tx,
        manager,
        sessionId,
        crypto.randomUUID(),
        core.sharedCart.getCart(tx.db, sessionId).version,
      );
      report.orders++;
      if (step.daysAgo > 30) report.outsideWindow++;
      for (const item of placed.items) {
        const cancelled = step.cancel !== undefined && item.dishName === SEED_DISHES[step.cancel]?.name;
        tx.db
          .update(schema.itemProgress)
          .set({ status: cancelled ? "Cancelled" : "Served" })
          .where(eq(schema.itemProgress.orderItemId, item.orderItemId))
          .run();
        report.items++;
        if (cancelled) report.cancelledItems++;
      }
    }
    at = now;
    core.tableSessions.closeSession(tx, manager, sessionId);
    return report;
  });
}
