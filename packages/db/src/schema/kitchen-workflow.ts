import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { flag, id, instant } from "./columns.ts";
import { orderItem } from "./ordering.ts";

// KitchenWorkflow block (BR6.x) incl. the shared cancel frame (R-01/R-03): Cancelled status,
// cancelRequested flag and CancelRequest table (written by U4, decided by U5).
export const itemProgress = sqliteTable(
  "item_progress",
  {
    orderItemId: id("order_item_id")
      .primaryKey()
      .references(() => orderItem.orderItemId),
    status: text("status", { enum: ["New", "Cooking", "Ready", "Served", "Cancelled"] })
      .notNull()
      .default("New"),
    version: integer("version").notNull().default(1),
    remakeCount: integer("remake_count").notNull().default(0),
    takeAway: flag("take_away").notNull().default(false),
    cancelRequested: flag("cancel_requested").notNull().default(false),
    sessionId: id("session_id").notNull(),
    ticketLabel: text("ticket_label").notNull(),
    dishName: text("dish_name").notNull(),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    placedByLabel: text("placed_by_label").notNull(),
    orderedAt: instant("ordered_at").notNull(),
    statusChangedAt: instant("status_changed_at").notNull(),
    /** When cooking last started (advance from New, or remake); null for rows older than this column. */
    cookingStartedAt: instant("cooking_started_at"),
    /** When the item last became Ready; cleared when it goes back to Cooking or New. */
    readyAt: instant("ready_at"),
  },
  (t) => [
    index("item_progress_status_changed").on(t.status, t.statusChangedAt),
    index("item_progress_session").on(t.sessionId),
  ],
);

export const cancelRequest = sqliteTable(
  "cancel_request",
  {
    cancelRequestId: id("cancel_request_id").primaryKey(),
    orderItemId: id("order_item_id")
      .notNull()
      .references(() => orderItem.orderItemId),
    requestedByKind: text("requested_by_kind", { enum: ["device", "staff"] }).notNull(),
    requestedById: id("requested_by_id").notNull(),
    requestedAt: instant("requested_at").notNull(),
    /** U4 (BR21.7): optional note of the requester, at most 200 characters, trimmed; null when none. */
    note: text("note"),
    // U4 adds "withdrawn" (BR21.8); the column is plain text, so no table change is needed for it.
    // "closed" (BR22.6): defensive close of a request still pending when its session is closed.
    decision: text("decision", {
      enum: ["approved", "rejected", "expired", "superseded", "withdrawn", "closed"],
    }),
    decidedBy: id("decided_by"),
    decidedAt: instant("decided_at"),
  },
  (t) => [
    // At most one pending request per item (entities.md).
    uniqueIndex("cancel_request_one_pending").on(t.orderItemId).where(sql`${t.decision} IS NULL`),
  ],
);

// Per-role switch for operating the kitchen board (FR4.2). A missing row means allowed (default on).
export const kitchenBoardAccess = sqliteTable("kitchen_board_access", {
  role: text("role", { enum: ["Waiter", "Kitchen", "Manager", "SuperAdmin"] }).primaryKey(),
  allowed: flag("allowed").notNull().default(true),
  updatedAt: instant("updated_at").notNull(),
});
