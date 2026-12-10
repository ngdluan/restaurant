import type { AdminActionInfo } from "@app/core";
import type { Logger } from "./logger.ts";

/**
 * One `admin.action` line per COMMITTED administrative change (NFR14.8, observability-design.md section 1),
 * written by the ApiLayer after the transaction commits, so a rollback or a refused request leaves none.
 * Only ids, role names, the NAMES of changed shop fields and the logo version go in: never a password, a phone
 * number, an address, a shop name, a user's display name or the logo itself (NFR14.9).
 */
export function logAdminAction(
  logger: Logger,
  requestId: string,
  actorId: string,
  info: AdminActionInfo,
): void {
  logger.info("admin.action", {
    requestId,
    actorId,
    action: info.action,
    ...(info.targetId !== undefined ? { targetId: info.targetId } : {}),
    ...(info.role !== undefined ? { role: info.role } : {}),
    ...(info.before !== undefined ? { before: info.before } : {}),
    ...(info.after !== undefined ? { after: info.after } : {}),
    ...(info.fields !== undefined ? { fields: info.fields } : {}),
    ...(info.logoVersion !== undefined ? { logoVersion: info.logoVersion } : {}),
  });
}
