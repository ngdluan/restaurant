import type { AdminActionInfo } from "../staff-access/admin.ts";

/**
 * The 14 `admin.action` names of U3 (NFR14.13). A union so a misspelt name is a compile error, not a log line
 * nobody finds. The line carries ids, field names and flag names only: never a name, description or image.
 */
export type MenuAction =
  | "dish.create"
  | "dish.update"
  | "dish.delete"
  | "dish.archive"
  | "dish.image.put"
  | "dish.image.delete"
  | "dish.availability"
  | "category.create"
  | "category.update"
  | "category.move"
  | "category.delete"
  | "ingredient.create"
  | "ingredient.update"
  | "ingredient.delete";

/** What a MenuCatalog write reports for the `admin.action` log line (written by ApiLayer after the commit). */
export interface MenuActionInfo extends AdminActionInfo {
  action: MenuAction;
  targetId: string;
}
