/**
 * Name comparison key (BR13.1 for tables, BR15.2, BR16.1, BR17.1 for dishes, categories, ingredients): trimmed,
 * Unicode NFC, lower-cased with the Vietnamese locale, so "Bàn 7" and "BÀN 7" are one name. Lives in @app/db
 * because `ensureNameKeys` (run by the migration script and server start) needs it, and @app/core (which depends
 * on @app/db) re-exports it.
 */
export function nameKey(name: string): string {
  return name.trim().normalize("NFC").toLocaleLowerCase("vi");
}

/** The stored name: trimmed and NFC, case kept. */
export function displayName(name: string): string {
  return name.trim().normalize("NFC");
}

/** U2 names, kept as aliases of the general functions. */
export const tableNameKey = nameKey;
export const tableDisplayName = displayName;
