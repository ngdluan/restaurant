import type { Role, StaffAccountView } from "@app/contracts";

/**
 * What the A1 screen offers. A mirror of the server rule for display only: the server decides (403/404) and its
 * answer is shown when the two ever differ (BR11.1, BR11.3, BR11.4, BR11.9).
 */
export function creatableRoles(viewer: Role): Role[] {
  if (viewer === "SuperAdmin") return ["Manager", "Waiter", "Kitchen"];
  if (viewer === "Manager") return ["Waiter", "Kitchen"];
  return [];
}

export interface RowActions {
  changeRole: Role[];
  lock: boolean;
  unlock: boolean;
  /** FR5.1: fix another person's display name and email. Passwords are never changed by an admin (FR4.1). */
  editProfile: boolean;
}

export function rowActions(viewer: { id: string; role: Role }, account: StaffAccountView): RowActions {
  const none: RowActions = { changeRole: [], lock: false, unlock: false, editProfile: false };
  const roles = creatableRoles(viewer.role);
  if (roles.length === 0 || account.staffAccountId === viewer.id) return none;
  const protectedOwner = account.isOwner;
  return {
    changeRole:
      protectedOwner || account.role === "SuperAdmin" ? [] : roles.filter((r) => r !== account.role),
    lock: !protectedOwner && account.status === "active",
    unlock: !protectedOwner && account.status === "locked",
    editProfile: true,
  };
}

export const FORBIDDEN_TEXT = "You don't have access";
