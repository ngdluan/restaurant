import type { Db } from "@app/db";
import { staffAccount } from "@app/db/schema/staff-access";
import { guestDevice } from "@app/db/schema/table-sessions";
import { asc, eq } from "drizzle-orm";

/**
 * Display labels that never expose an id (BR20.7, BR21.5): "Guest N" for a device and the generic role name for
 * staff ("Waiter" or "Manager"; SuperAdmin reads as "Manager", Kitchen as "Kitchen"). The label travels on channels
 * every guest of the session receives, so a staff member's own display name must not be part of it.
 */

/** N is the 1-based position of the device in the session ordered by (joinedAt, guestDeviceId), left devices included. */
export function deviceLabels(db: Db, sessionId: string): Map<string, string> {
  const rows = db
    .select({ id: guestDevice.guestDeviceId })
    .from(guestDevice)
    .where(eq(guestDevice.sessionId, sessionId))
    .orderBy(asc(guestDevice.joinedAt), asc(guestDevice.guestDeviceId))
    .all();
  return new Map(rows.map((r, i) => [r.id, `Guest ${i + 1}`]));
}

export function staffRoleLabel(role: string | undefined): string {
  if (role === "Waiter") return "Waiter";
  if (role === "Kitchen") return "Kitchen";
  return "Manager";
}

export function staffLabels(db: Db, ids: string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const id of new Set(ids)) {
    const row = db
      .select({ role: staffAccount.role })
      .from(staffAccount)
      .where(eq(staffAccount.staffAccountId, id))
      .get();
    out.set(id, staffRoleLabel(row?.role));
  }
  return out;
}

/** Label of whoever is named by (kind, id) inside one session. */
export function actorLabel(
  db: Db,
  sessionId: string,
  who: { kind: "device" | "staff"; id: string },
  cache?: { devices?: Map<string, string> },
): string {
  if (who.kind === "device") {
    const map = cache?.devices ?? deviceLabels(db, sessionId);
    return map.get(who.id) ?? "Guest";
  }
  return staffLabels(db, [who.id]).get(who.id) ?? "Manager";
}
