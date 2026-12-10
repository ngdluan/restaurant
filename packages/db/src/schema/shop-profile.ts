import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { id } from "./columns.ts";

// ShopProfile block: exactly one row (U1 reads the seeded row; U2 edits it and stores the logo on disk).
export const shopSettings = sqliteTable("shop_settings", {
  shopSettingsId: id("shop_settings_id").primaryKey(),
  name: text("name").notNull().default("My Restaurant"),
  logoPath: text("logo_path"),
  /** U2: detected from the file content, never from the upload (BR12.2); null together with logoPath. */
  logoMime: text("logo_mime", { enum: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"] }),
  /** U2: +1 on every change or removal; part of the logo URL so browsers fetch the new file (BR12.3). */
  logoVersion: integer("logo_version").notNull().default(0),
  phone: text("phone"),
  address: text("address"),
  primaryColor: text("primary_color").notNull(),
});
