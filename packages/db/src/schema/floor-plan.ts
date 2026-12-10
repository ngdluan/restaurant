import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { flag, id } from "./columns.ts";

// FloorPlan block.
export const diningTable = sqliteTable(
  "dining_table",
  {
    tableId: id("table_id").primaryKey(),
    name: text("name").notNull(),
    /** U2: trimmed, NFC, Vietnamese-lowercase form of `name`; computed by the server (BR13.1). */
    nameKey: text("name_key").notNull().default(""),
    seats: integer("seats"),
    area: text("area"),
    archived: flag("archived").notNull().default(false),
    openSessionCount: integer("open_session_count").notNull().default(0),
    hasSessionHistory: flag("has_session_history").notNull().default(false),
  },
  // U2 replaces U1's case-sensitive `dining_table_active_name` (on `name`) with this one.
  (t) => [uniqueIndex("dining_table_active_name_key").on(t.nameKey).where(sql`${t.archived} = 0`)],
);
