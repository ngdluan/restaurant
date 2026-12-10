// Logo files (BR12.2, BR12.3, BR12.7): type from the CONTENT, random server-made name, write-then-rename,
// the old file removed only after the transaction commits. The file handling is the shared `uploads/` module
// (U3 generalised it for dish images); this file keeps the logo rules: types, size, error message, ShopSettings.
import { DomainError, LOGO_ERROR_MESSAGE, LOGO_MAX_BYTES, UPLOAD_EXTENSIONS } from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { shopSettings } from "@app/db/schema/shop-profile";
import { eq } from "drizzle-orm";
import {
  newUploadName,
  type PreparedUpload,
  purgeOrphans,
  removeUploadAfterCommit,
  removeUploadFile,
  sniffImage as sniff,
  uploadNamePattern,
  writeUploadFile,
} from "../uploads/index.ts";
import { ensureShopRow } from "./update.ts";

export { EXT_TO_MIME, type ImageKind, type ImageMime as LogoMime } from "../uploads/index.ts";

/** Detects PNG, JPEG, WebP or SVG from the bytes (a logo may be an SVG, UPLOAD_EXTENSIONS.logo). */
export const sniffImage = (bytes: Uint8Array) => sniff(bytes, UPLOAD_EXTENSIONS.logo);

export function logoError(): DomainError {
  return new DomainError("VALIDATION_FAILED", { fields: { logo: LOGO_ERROR_MESSAGE } });
}

export type PreparedLogo = PreparedUpload;

/** Name of a logo file: prefix from UPLOAD_PREFIXES + 128 random bits + extension (never from the upload). */
export const LOGO_NAME = uploadNamePattern("logo");

/** Outside the transaction: check the bytes, write `<name>.tmp`, rename to `<name>`. */
export function prepareLogo(bytes: Uint8Array, uploadsDir: string): PreparedLogo {
  if (bytes.byteLength === 0 || bytes.byteLength > LOGO_MAX_BYTES) throw logoError();
  const kind = sniffImage(bytes);
  if (!kind) throw logoError();
  const fileName = newUploadName("logo", kind.ext);
  writeUploadFile(uploadsDir, fileName, bytes);
  return { fileName, mime: kind.mime, uploadsDir };
}

/** Undo `prepareLogo` when the transaction did not happen (never throws). */
export function cleanupLogo(prepared: PreparedLogo): void {
  removeUploadFile(prepared.uploadsDir, prepared.fileName);
}

/** Inside the transaction: point ShopSettings at the new file, `logoVersion + 1`, old file removed after commit. */
export function setLogo(tx: Tx, prepared: PreparedLogo): { logoVersion: number } {
  const row = ensureShopRow(tx.db);
  const logoVersion = row.logoVersion + 1;
  tx.db
    .update(shopSettings)
    .set({ logoPath: prepared.fileName, logoMime: prepared.mime, logoVersion })
    .where(eq(shopSettings.shopSettingsId, row.shopSettingsId))
    .run();
  removeUploadAfterCommit(tx, "logo", prepared.uploadsDir, row.logoPath);
  return { logoVersion };
}

/** BR12.7: remove the logo; with none set this changes nothing (idempotent). */
export function clearLogo(tx: Tx, uploadsDir: string): { logoVersion: number; changed: boolean } {
  const row = ensureShopRow(tx.db);
  if (!row.logoPath) return { logoVersion: row.logoVersion, changed: false };
  const logoVersion = row.logoVersion + 1;
  tx.db
    .update(shopSettings)
    .set({ logoPath: null, logoMime: null, logoVersion })
    .where(eq(shopSettings.shopSettingsId, row.shopSettingsId))
    .run();
  removeUploadAfterCommit(tx, "logo", uploadsDir, row.logoPath);
  return { logoVersion, changed: true };
}

/**
 * Start-up cleanup (reliability-design.md section 2): delete `logo-*` files (and `.tmp` leftovers) that
 * ShopSettings does not reference. Touches only the `logo-` prefix, so other blocks' files are safe. The caller
 * runs it only when the uploads folder is paired with the open database.
 */
export function purgeOrphanLogos(db: Db, uploadsDir: string, warn?: (message: string) => void): string[] {
  const current = db.select({ logoPath: shopSettings.logoPath }).from(shopSettings).get()?.logoPath ?? null;
  return purgeOrphans("logo", uploadsDir, new Set(current ? [current] : []), warn);
}
