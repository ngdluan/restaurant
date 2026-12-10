// W1 permissions in one place (bảng phân quyền): the server enforces the same with x-roles and the domain functions.
import type { Role } from "@app/contracts";

/** Ready -> Served is the Waiter's step (Kitchen does it on K1); Manager and SuperAdmin never advance (BR6.5). */
export const canMarkServed = (role: Role): boolean => role === "Waiter";

/** Cancel item, Request cancel and Withdraw (BR25.1): Waiter, Manager, SuperAdmin. Never Kitchen (BR25.3). */
export const canCancelFromW1 = (role: Role): boolean => role !== "Kitchen";

/** Order for guest and Sold out (AC5.1.5, AC5.2.4). */
export const canOrderFor = (role: Role): boolean => role !== "Kitchen";
export const canSoldOut = (role: Role): boolean => role !== "Kitchen";

export type W1Tab = "ready" | "sessions";

export function readyTabLabel(count: number): string {
  return `Ready to serve (${count})`;
}

/** The note of a cancel request is at most 200 characters (BR21.7); the dialog counts them. */
export const CANCEL_NOTE_MAX = 200;
export function noteCounter(note: string): string {
  return `${note.length} / ${CANCEL_NOTE_MAX}`;
}
