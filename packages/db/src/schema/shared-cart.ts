import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { id, instant } from "./columns.ts";
import { dish } from "./menu-catalog.ts";
import { tableSession } from "./table-sessions.ts";

// SharedCart block (BR4.3): one cart per session.
export const cart = sqliteTable("cart", {
  cartId: id("cart_id").primaryKey(),
  sessionId: id("session_id")
    .notNull()
    .unique()
    .references(() => tableSession.sessionId),
  version: integer("version").notNull().default(0),
  updatedAt: instant("updated_at").notNull(),
});

export const cartLine = sqliteTable(
  "cart_line",
  {
    cartLineId: id("cart_line_id").primaryKey(),
    cartId: id("cart_id")
      .notNull()
      .references(() => cart.cartId),
    dishId: id("dish_id")
      .notNull()
      .references(() => dish.dishId),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    addedByKind: text("added_by_kind", { enum: ["device", "staff"] }).notNull(),
    addedById: id("added_by_id").notNull(),
    updatedAt: instant("updated_at").notNull(),
  },
  (t) => [index("cart_line_cart").on(t.cartId)],
);
