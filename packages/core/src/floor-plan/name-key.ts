import { displayName, nameKey } from "@app/db";

/** BR13.1: stored name (trimmed, NFC) and comparison key (also lower-cased with the Vietnamese locale). */
export function normalizeTableName(name: string): { name: string; nameKey: string } {
  return { name: displayName(name), nameKey: nameKey(name) };
}
