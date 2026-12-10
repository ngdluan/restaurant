import { DomainError, type UpdateShopBody } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { shopSettings } from "@app/db/schema/shop-profile";
import { eq } from "drizzle-orm";
import { ulid } from "../ids.ts";

type ShopRow = typeof shopSettings.$inferSelect;

export const DEFAULT_SHOP_NAME = "My Restaurant";
export const DEFAULT_PRIMARY_COLOR = "#B4532A";

/** The single ShopSettings row, created with the defaults when a fresh database has none yet. */
export function ensureShopRow(db: Db): ShopRow {
  const existing = db.select().from(shopSettings).get();
  if (existing) return existing;
  const row = {
    shopSettingsId: ulid(),
    name: DEFAULT_SHOP_NAME,
    logoPath: null,
    logoMime: null,
    logoVersion: 0,
    phone: null,
    address: null,
    primaryColor: DEFAULT_PRIMARY_COLOR,
  } satisfies ShopRow;
  db.insert(shopSettings).values(row).run();
  return row;
}

const PHONE = /^[0-9\s+\-()]*$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * PUT /admin/shop (BR12.1): replaces all four fields; an empty phone or address clears the value.
 * Returns the names of the fields that actually changed (for the `shop.update` log line, never their values).
 */
export function updateShop(tx: Tx, body: UpdateShopBody): { changed: string[] } {
  const name = body.name.trim();
  const phone = body.phone.trim();
  const address = body.address.trim();
  const fields: Record<string, string> = {};
  if (name.length < 1 || name.length > 80) fields.name = "Enter 1-80 characters";
  if (phone.length > 30 || !PHONE.test(phone))
    fields.phone = "Up to 30 characters: digits, spaces and + - ( )";
  if (address.length > 200) fields.address = "Up to 200 characters";
  if (!COLOR.test(body.primaryColor)) fields.primaryColor = "Use the form #RRGGBB";
  if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });

  const row = ensureShopRow(tx.db);
  const next = {
    name,
    phone: phone === "" ? null : phone,
    address: address === "" ? null : address,
    primaryColor: body.primaryColor,
  };
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => row[k] !== next[k]);
  tx.db.update(shopSettings).set(next).where(eq(shopSettings.shopSettingsId, row.shopSettingsId)).run();
  return { changed };
}
