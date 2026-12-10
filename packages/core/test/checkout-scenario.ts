// U6 test helpers shared by the checkout tests. Fake data only.
import { expect } from "bun:test";
import type { CheckoutDecision, ItemStatus, OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { eq, sql } from "drizzle-orm";
import type { CheckoutBodyInput, CheckoutOutcome } from "../src/checkout/index.ts";
import type { CoreFixture } from "./fixtures.ts";
import { advance, type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

export interface Spec {
  dish: number;
  quantity?: number;
  /** Where the item ends up before checkout. */
  to: ItemStatus;
}

/** Open a session and place one item per spec, moved to the wanted status by the kitchen and the waiter. */
export function sessionWith(
  fx: CoreFixture,
  specs: Spec[],
  tableIndex = 0,
): { s: OpenedSession; items: OrderItemView[] } {
  const s = openWithGuest(fx, tableIndex);
  const items: OrderItemView[] = [];
  for (const spec of specs) {
    const placed = placeOrder(fx, s, [{ dish: spec.dish, quantity: spec.quantity ?? 1 }]).items[0];
    if (!placed) throw new Error("no item");
    let item = placed;
    // New -> Cooking and Cooking -> Ready are the kitchen's; Ready -> Served is the waiter's.
    const who = { New: "kitchen", Cooking: "kitchen", Ready: "waiter" } as const;
    while (item.status !== spec.to && item.status in who)
      item = advance(fx, fx.actors[who[item.status as keyof typeof who]], item);
    items.push(item);
  }
  return { s, items };
}

export const previewOf = (fx: CoreFixture, sessionId: string) =>
  fx.core.checkout.preview(fx.database.db, sessionId);

/** Confirm as the manager with the current fingerprint unless `body` overrides it. */
export function confirm(
  fx: CoreFixture,
  sessionId: string,
  decisions?: CheckoutDecision[],
  body: Partial<CheckoutBodyInput> = {},
  actor = fx.actors.manager,
): CheckoutOutcome {
  const view = previewOf(fx, sessionId);
  return fx.database.writeTx((tx) =>
    fx.core.checkout.confirm(tx, actor, sessionId, {
      fingerprint: view.fingerprint,
      ...(decisions ? { decisions } : {}),
      ...body,
    }),
  );
}

/** Everything a checkout may touch, as one comparable value (NFR4.22: a failed checkout leaves it unchanged). */
export function snapshot(fx: CoreFixture): string {
  const db = fx.database.db;
  return JSON.stringify({
    sessions: db.select().from(schema.tableSession).all(),
    items: db.select().from(schema.itemProgress).orderBy(schema.itemProgress.orderItemId).all(),
    requests: db.select().from(schema.cancelRequest).orderBy(schema.cancelRequest.cancelRequestId).all(),
    records: db.select().from(schema.checkoutRecord).all(),
    codes: db.select().from(schema.joinCode).all(),
    tables: db.select().from(schema.diningTable).all(),
  });
}

/** NFR4.23: the invariants of a closed session; the total is recomputed with plain SQL, not `checkoutTotal`. */
export function assertCheckoutInvariants(fx: CoreFixture, sessionId: string): void {
  const db = fx.database.db;
  const session = db
    .select()
    .from(schema.tableSession)
    .where(eq(schema.tableSession.sessionId, sessionId))
    .get();
  expect(session?.status).toBe("closed");
  const records = db
    .select()
    .from(schema.checkoutRecord)
    .where(eq(schema.checkoutRecord.sessionId, sessionId))
    .all();
  expect(records).toHaveLength(1);
  const [row] = db.all<{ t: number }>(sql`
    SELECT COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS t
    FROM item_progress ip JOIN order_item oi ON oi.order_item_id = ip.order_item_id
    WHERE ip.session_id = ${sessionId} AND ip.status != 'Cancelled'`);
  expect(records[0]?.total).toBe(row?.t);
  const open = db.all<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM cancel_request cr JOIN item_progress ip ON ip.order_item_id = cr.order_item_id
    WHERE ip.session_id = ${sessionId} AND cr.decision IS NULL`);
  expect(open[0]?.n).toBe(0);
  const flagged = db.all<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM item_progress WHERE session_id = ${sessionId} AND cancel_requested = 1`);
  expect(flagged[0]?.n).toBe(0);
  const codes = db.select().from(schema.joinCode).where(eq(schema.joinCode.sessionId, sessionId)).all();
  expect(codes.filter((c) => !c.usedAt && !c.invalidatedAt)).toHaveLength(0);
}
