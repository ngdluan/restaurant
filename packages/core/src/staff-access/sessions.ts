import type { Tx } from "@app/db";
import { staffSession } from "@app/db/schema/staff-access";
import { and, eq, isNull, ne } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";

/**
 * Revoke the open sessions of one user inside `tx` (lock, password reset by an admin, password change).
 * `exceptTokenHash` keeps one session alive: the session that is changing its own password (FR3.3).
 */
export function revokeSessions(tx: Tx, clock: Clock, userId: string, exceptTokenHash?: string): void {
  const conditions = [eq(staffSession.staffAccountId, userId), isNull(staffSession.revokedAt)];
  if (exceptTokenHash) conditions.push(ne(staffSession.tokenHash, exceptTokenHash));
  tx.db
    .update(staffSession)
    .set({ revokedAt: iso(clock.now()) })
    .where(and(...conditions))
    .run();
}
