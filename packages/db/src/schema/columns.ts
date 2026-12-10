import { integer, text } from "drizzle-orm/sqlite-core";

// Column helpers shared by every block's schema file.
// id: ULID text; instant: ISO 8601 UTC text (sortable); money: integer VND; flag: 0/1 boolean.

export const id = (name: string) => text(name);
export const instant = (name: string) => text(name);
export const money = (name: string) => integer(name);
export const flag = (name: string) => integer(name, { mode: "boolean" });
