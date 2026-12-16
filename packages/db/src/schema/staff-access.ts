import { sql } from "drizzle-orm";
import { index, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { flag, id, instant } from "./columns.ts";

// StaffAccess block (BR1.x). Since migration 0007 the table is the shared `user` table: staff and, later,
// customers. The primary-key column keeps its old name `staff_account_id` so every foreign key stays valid.
export const user = sqliteTable(
  "user",
  {
    staffAccountId: id("staff_account_id").primaryKey(),
    // Null for a user who cannot sign in with a password (a customer or a future SSO-only user).
    username: text("username").unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash"),
    email: text("email").unique(),
    role: text("role", { enum: ["SuperAdmin", "Manager", "Waiter", "Kitchen", "Customer"] }).notNull(),
    status: text("status", { enum: ["active", "locked"] })
      .notNull()
      .default("active"),
    isOwner: flag("is_owner").notNull().default(false),
    // Where the avatar came from: a file the user uploaded, or a photo from a sign-in provider (later). Null = none.
    avatarSource: text("avatar_source", { enum: ["uploaded", "provider"] }),
    avatarUrl: text("avatar_url"),
    createdAt: instant("created_at").notNull(),
    updatedAt: instant("updated_at"),
  },
  (t) => [
    // Exactly one owner account at most (entities.md constraint).
    uniqueIndex("staff_account_one_owner").on(t.isOwner).where(sql`${t.isOwner} = 1`),
  ],
);

/** Old name, kept so imports that were not touched keep compiling. */
export const staffAccount = user;

// One row per sign-in identity of a user (Google SSO later); no route or screen uses it yet (FR6.2).
export const userIdentity = sqliteTable(
  "user_identity",
  {
    userIdentityId: id("user_identity_id").primaryKey(),
    userId: id("user_id")
      .notNull()
      .references(() => user.staffAccountId),
    provider: text("provider").notNull(),
    subject: text("subject").notNull(),
    createdAt: instant("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("user_identity_provider_subject").on(t.provider, t.subject),
    index("user_identity_user").on(t.userId),
  ],
);

// The role x permission matrix (FR1.3). A missing row means "the default of the catalogue" (see contracts).
export const rolePermission = sqliteTable(
  "role_permission",
  {
    role: text("role", { enum: ["SuperAdmin", "Manager", "Waiter", "Kitchen", "Customer"] }).notNull(),
    permission: text("permission").notNull(),
    granted: flag("granted").notNull(),
    updatedAt: instant("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.role, t.permission] })],
);

export const staffSession = sqliteTable(
  "staff_session",
  {
    staffSessionId: id("staff_session_id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    staffAccountId: id("staff_account_id")
      .notNull()
      .references(() => user.staffAccountId),
    createdAt: instant("created_at").notNull(),
    expiresAt: instant("expires_at").notNull(),
    revokedAt: instant("revoked_at"),
  },
  (t) => [
    uniqueIndex("staff_session_token_hash").on(t.tokenHash),
    index("staff_session_account").on(t.staffAccountId),
  ],
);
