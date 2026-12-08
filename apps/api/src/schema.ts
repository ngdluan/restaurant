import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";

export const staff = sqliteTable("staff", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  role: text("role", { enum: ["manager", "kitchen"] }).notNull(),
  credentialHash: text("credential_hash").notNull(),
});
export const tables = sqliteTable("tables", {
  id: text("id").primaryKey(),
  label: text("label").notNull().unique(),
});
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  tableId: text("table_id")
    .notNull()
    .references(() => tables.id),
  label: text("label").notNull(),
  status: text("status", { enum: ["open", "checkout", "closed"] }).notNull(),
});
export const qrCredentials = sqliteTable("qr_credentials", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at").notNull(),
});
export const guestGrants = sqliteTable("guest_grants", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id),
  tokenHash: text("token_hash").notNull().unique(),
  status: text("status", {
    enum: ["active", "suspended", "revoked"],
  }).notNull(),
});
export const menu = sqliteTable("menu", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  available: integer("available", { mode: "boolean" }).notNull(),
});
export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessions.id),
  createdAt: integer("created_at").notNull(),
  revision: integer("revision").notNull(),
});
export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id),
  menuItemId: text("menu_item_id")
    .notNull()
    .references(() => menu.id),
  quantity: integer("quantity").notNull(),
  priceSnapshot: integer("price_snapshot").notNull(),
  status: text("status", { enum: ["received"] }).notNull(),
});
export const submissions = sqliteTable(
  "submissions",
  {
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id),
    key: text("key").notNull(),
    payloadHash: text("payload_hash").notNull(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.key] })],
);
