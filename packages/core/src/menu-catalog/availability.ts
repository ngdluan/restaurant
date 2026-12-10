// Sold out / Hidden flags (BR15.5): Waiter may send soldOut but never hidden; the change is announced after commit
// to the staff channel and to every open session channel so customer menus update at once (BR15.9).
import {
  type Actor,
  type AdminDishView,
  type AvailabilityBody,
  type Channel,
  DomainError,
  type Role,
  sessionChannel,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { dish } from "@app/db/schema/menu-catalog";
import { eq } from "drizzle-orm";
import { emit } from "../context.ts";
import type { MenuActionInfo } from "./actions.ts";
import { activeDish, adminDish } from "./admin-dishes.ts";

/** Only SuperAdmin and Manager may change Hidden. */
export const canSetHidden = (role: Role | Actor["role"]): boolean =>
  role === "SuperAdmin" || role === "Manager";

export function setAvailability(
  tx: Tx,
  actor: Actor,
  dishId: string,
  body: AvailabilityBody,
  /** TableSessions' lookup (a block only touches its own tables): ids of the sessions that are open now. */
  openSessionIds: (db: Db) => string[],
): { dish: AdminDishView; info: MenuActionInfo | null } {
  if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
  // Before reading the dish: a Waiter learns nothing about whether the dish exists.
  if (body.hidden !== undefined && !canSetHidden(actor.role)) throw new DomainError("FORBIDDEN");
  if (actor.role !== "Waiter" && !canSetHidden(actor.role)) throw new DomainError("FORBIDDEN"); // Kitchen
  const row = activeDish(tx.db, dishId);
  const set: { soldOut?: boolean; hidden?: boolean } = {};
  const fields: string[] = [];
  if (body.soldOut !== undefined && body.soldOut !== row.soldOut) {
    set.soldOut = body.soldOut;
    fields.push("soldOut");
  }
  if (body.hidden !== undefined && body.hidden !== row.hidden) {
    set.hidden = body.hidden;
    fields.push("hidden");
  }
  if (fields.length === 0) return { dish: adminDish(tx.db, row), info: null };
  tx.db.update(dish).set(set).where(eq(dish.dishId, dishId)).run();
  const next = { ...row, ...set };
  const channels: Channel[] = ["staff", ...openSessionIds(tx.db).map(sessionChannel)];
  emit(tx, "dish.availability_changed", channels, { dishId, soldOut: next.soldOut, hidden: next.hidden });
  return {
    dish: adminDish(tx.db, next),
    info: { action: "dish.availability", targetId: dishId, fields },
  };
}
