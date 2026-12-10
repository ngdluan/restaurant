import { sql } from "drizzle-orm";
import { index, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { flag, id, instant } from "./columns.ts";

// StaffAccess block (BR1.x).
export const staffAccount = sqliteTable(
  "staff_account",
  {
    staffAccountId: id("staff_account_id").primaryKey(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["SuperAdmin", "Manager", "Waiter", "Kitchen"] }).notNull(),
    status: text("status", { enum: ["active", "locked"] })
      .notNull()
      .default("active"),
    isOwner: flag("is_owner").notNull().default(false),
    createdAt: instant("created_at").notNull(),
  },
  (t) => [
    // Exactly one owner account at most (entities.md constraint).
    uniqueIndex("staff_account_one_owner").on(t.isOwner).where(sql`${t.isOwner} = 1`),
  ],
);

export const staffSession = sqliteTable(
  "staff_session",
  {
    staffSessionId: id("staff_session_id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    staffAccountId: id("staff_account_id")
      .notNull()
      .references(() => staffAccount.staffAccountId),
    createdAt: instant("created_at").notNull(),
    expiresAt: instant("expires_at").notNull(),
    revokedAt: instant("revoked_at"),
  },
  (t) => [
    uniqueIndex("staff_session_token_hash").on(t.tokenHash),
    index("staff_session_account").on(t.staffAccountId),
  ],
);
