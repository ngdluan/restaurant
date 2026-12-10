import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { id, instant, money } from "./columns.ts";
import { dish } from "./menu-catalog.ts";
import { tableSession } from "./table-sessions.ts";

// Ordering block (BR5.x).
export const order = sqliteTable(
  "order",
  {
    orderId: id("order_id").primaryKey(),
    sessionId: id("session_id")
      .notNull()
      .references(() => tableSession.sessionId),
    idempotencyKey: text("idempotency_key").notNull(),
    placedByKind: text("placed_by_kind", { enum: ["device", "staff"] }).notNull(),
    placedById: id("placed_by_id").notNull(),
    placedByName: text("placed_by_name").notNull(),
    createdAt: instant("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("order_session_idempotency").on(t.sessionId, t.idempotencyKey),
    index("order_session").on(t.sessionId),
  ],
);

export const orderItem = sqliteTable(
  "order_item",
  {
    orderItemId: id("order_item_id").primaryKey(),
    orderId: id("order_id")
      .notNull()
      .references(() => order.orderId),
    dishId: id("dish_id")
      .notNull()
      .references(() => dish.dishId),
    dishNameSnapshot: text("dish_name_snapshot").notNull(),
    unitPrice: money("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    note: text("note"),
  },
  (t) => [index("order_item_order").on(t.orderId)],
);
