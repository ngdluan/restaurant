import { sql } from "drizzle-orm";
import { index, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { id, instant } from "./columns.ts";
import { diningTable } from "./floor-plan.ts";
import { user } from "./staff-access.ts";

// TableSessions block (BR3.x).
export const tableSession = sqliteTable(
  "table_session",
  {
    sessionId: id("session_id").primaryKey(),
    tableId: id("table_id")
      .notNull()
      .references(() => diningTable.tableId),
    tableNameSnapshot: text("table_name_snapshot").notNull(),
    label: text("label").notNull(),
    status: text("status", { enum: ["open", "closed"] })
      .notNull()
      .default("open"),
    openedAt: instant("opened_at").notNull(),
    openedBy: id("opened_by")
      .notNull()
      .references(() => user.staffAccountId),
    closedAt: instant("closed_at"),
  },
  (t) => [
    index("table_session_table_status").on(t.tableId, t.status),
    // label unique among OPEN sessions of the same table (entities.md).
    uniqueIndex("table_session_open_label").on(t.tableId, t.label).where(sql`${t.status} = 'open'`),
  ],
);

export const guestDevice = sqliteTable(
  "guest_device",
  {
    guestDeviceId: id("guest_device_id").primaryKey(),
    sessionId: id("session_id")
      .notNull()
      .references(() => tableSession.sessionId),
    deviceTokenHash: text("device_token_hash").notNull(),
    joinedAt: instant("joined_at").notNull(),
    lastSeenAt: instant("last_seen_at").notNull(),
    leftAt: instant("left_at"),
    // A registered customer behind this device (FR6.3); null for the anonymous QR flow, which is unchanged.
    userId: id("user_id").references(() => user.staffAccountId),
  },
  (t) => [
    uniqueIndex("guest_device_token_hash").on(t.deviceTokenHash),
    index("guest_device_session").on(t.sessionId),
  ],
);

export const joinCode = sqliteTable(
  "join_code",
  {
    joinCodeId: id("join_code_id").primaryKey(),
    sessionId: id("session_id")
      .notNull()
      .references(() => tableSession.sessionId),
    tokenHash: text("token_hash").notNull(),
    /** Six easy-to-type characters: another handle to the same one-time code (null on rows made before it existed). */
    shortCode: text("short_code"),
    createdByKind: text("created_by_kind", { enum: ["staff", "device"] }).notNull(),
    createdById: id("created_by_id").notNull(),
    createdAt: instant("created_at").notNull(),
    expiresAt: instant("expires_at").notNull(),
    usedAt: instant("used_at"),
    usedByDeviceId: id("used_by_device_id").references(() => guestDevice.guestDeviceId),
    invalidatedAt: instant("invalidated_at"),
  },
  (t) => [
    uniqueIndex("join_code_token_hash").on(t.tokenHash),
    uniqueIndex("join_code_short_code").on(t.shortCode),
    index("join_code_session").on(t.sessionId),
  ],
);
