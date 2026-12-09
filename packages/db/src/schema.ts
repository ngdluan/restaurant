import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/** Cài đặt quán (một dòng duy nhất, id=1). */
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey({ mode: "number" }).default(1),
  restaurantName: text("restaurant_name").notNull().default("Quán Vị Quê"),
  logoPath: text("logo_path"),
  address: text("address"),
  phone: text("phone"),
  updatedAt: text("updated_at").notNull(),
});

export const users = sqliteTable("users", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["manager", "server", "kitchen"] }).notNull(),
  canOrderOnBehalf: integer("can_order_on_behalf", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: text("created_at").notNull(),
});

export const tables = sqliteTable("tables", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  label: text("label").notNull().unique(),
  capacity: integer("capacity").notNull().default(4),
});

/** Phiên phục vụ: 1-A, 1-B trên cùng một bàn. */
export const serviceSessions = sqliteTable("service_sessions", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  code: text("code").notNull(), // "1-A"
  tableId: integer("table_id")
    .notNull()
    .references(() => tables.id),
  status: text("status", {
    enum: ["open", "ordering", "checked_out", "closed"],
  }).notNull(),
  guestName: text("guest_name"),
  openedBy: integer("opened_by")
    .notNull()
    .references(() => users.id),
  checkedOutAt: text("checked_out_at"),
  createdAt: text("created_at").notNull(),
});

/** Token QR có thời hạn, trỏ tới một phiên. */
export const qrTokens = sqliteTable("qr_tokens", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  sessionId: integer("session_id")
    .notNull()
    .references(() => serviceSessions.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull(),
});

export const menuCategories = sqliteTable("menu_categories", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const menuItems = sqliteTable("menu_items", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  categoryId: integer("category_id")
    .notNull()
    .references(() => menuCategories.id),
  name: text("name").notNull(),
  description: text("description"),
  price: real("price").notNull(),
  image: text("image"),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const orders = sqliteTable("orders", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  sessionId: integer("session_id")
    .notNull()
    .references(() => serviceSessions.id),
  status: text("status", {
    enum: ["draft", "pending_customer", "confirmed", "closed"],
  }).notNull(),
  placedBy: text("placed_by", { enum: ["guest", "staff"] }).notNull(),
  placedByUserId: integer("placed_by_user_id").references(() => users.id),
  note: text("note"),
  createdAt: text("created_at").notNull(),
  confirmedAt: text("confirmed_at"),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),
  menuItemId: integer("menu_item_id")
    .notNull()
    .references(() => menuItems.id),
  quantity: integer("quantity").notNull(),
  note: text("note"),
  kitchenStatus: text("kitchen_status", {
    enum: ["new", "preparing", "ready", "served"],
  })
    .notNull()
    .default("new"),
  unitPrice: real("unit_price").notNull(),
});

/** Outbox sự kiện cho SSE reconnect theo Last-Event-ID. */
export const events = sqliteTable("events", {
  id: integer("id")
    .primaryKey({ mode: "number" }),
  topic: text("topic").notNull(), // "kitchen" | "session:3" | "manage"
  type: text("type").notNull(),
  payload: text("payload").notNull(), // JSON
  createdAt: text("created_at").notNull(),
});
