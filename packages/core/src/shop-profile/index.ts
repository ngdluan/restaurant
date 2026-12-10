import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ShopProfile } from "@app/contracts";
import type { Db } from "@app/db";
import { shopSettings } from "@app/db/schema/shop-profile";

export * from "./logo.ts";
export * from "./update.ts";

const DEFAULT_SHOP: ShopProfile = {
  name: "My Restaurant",
  logoUrl: null,
  phone: null,
  address: null,
  primaryColor: "#B4532A",
};

export interface ShopReadOptions {
  /** Where logo files live. Without it the logo URL is built without checking the file (join page, tests). */
  uploadsDir?: string;
  warn?: (message: string) => void;
}

/** One warning per missing logo file and process start (NFR8.6), not one per request. */
const warnedMissing = new Set<string>();
export function resetMissingLogoWarnings(): void {
  warnedMissing.clear();
}

/**
 * ShopProfile read (BR12.5): `/uploads/{logoPath}?v={logoVersion}`; when the file is gone the shop has no logo
 * (the UI shows the first letter of the name) and one warning is logged.
 */
export function getShop(db: Db, options: ShopReadOptions = {}): ShopProfile {
  const row = db.select().from(shopSettings).get();
  if (!row) return DEFAULT_SHOP;
  let logoUrl: string | null = row.logoPath ? `/uploads/${row.logoPath}?v=${row.logoVersion}` : null;
  if (row.logoPath && options.uploadsDir && !existsSync(join(options.uploadsDir, row.logoPath))) {
    if (!warnedMissing.has(row.logoPath)) {
      warnedMissing.add(row.logoPath);
      options.warn?.("shop logo file is missing; showing no logo");
    }
    logoUrl = null;
  }
  return {
    name: row.name,
    logoUrl,
    phone: row.phone,
    address: row.address,
    primaryColor: row.primaryColor,
  };
}
