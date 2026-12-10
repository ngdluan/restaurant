import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { id, instant, money } from "./columns.ts";
import { staffAccount } from "./staff-access.ts";
import { tableSession } from "./table-sessions.ts";

// Checkout block (BR8.x).
export const checkoutRecord = sqliteTable("checkout_record", {
  checkoutId: id("checkout_id").primaryKey(),
  sessionId: id("session_id")
    .notNull()
    .unique()
    .references(() => tableSession.sessionId),
  total: money("total").notNull(),
  paymentMethod: text("payment_method", { enum: ["Cash at counter"] }).notNull(),
  checkedOutAt: instant("checked_out_at").notNull(),
  checkedOutBy: id("checked_out_by")
    .notNull()
    .references(() => staffAccount.staffAccountId),
  itemDecisions: text("item_decisions", { mode: "json" }).$type<unknown[]>().notNull().default([]),
});
