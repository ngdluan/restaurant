import type { HomeScreen, Me, Permission } from "@app/contracts";
import { createContext, useContext } from "react";

export const StaffContext = createContext<Me | null>(null);
/** Re-reads GET /auth/me (after a new avatar or a changed permission), so the top menu follows at once. */
export const ReloadMeContext = createContext<() => void>(() => undefined);

export function useStaff(): Me {
  const me = useContext(StaffContext);
  if (!me) throw new Error("useStaff must be used inside the staff layout");
  return me;
}

export function useReloadMe(): () => void {
  return useContext(ReloadMeContext);
}

/** Screens a role may open (the server enforces the same rules with x-roles). */
export const HOME_PATH: Record<HomeScreen, "/k1" | "/m1" | "/w1" | "/a1"> = {
  K1: "/k1",
  M1: "/m1",
  W1: "/w1",
  A1: "/a1",
};

export const NAV_BY_ROLE: Record<Me["role"], HomeScreen[]> = {
  Kitchen: ["K1"],
  Waiter: ["W1", "K1"],
  Manager: ["M1", "K1", "W1"],
  SuperAdmin: ["A1", "M1", "K1", "W1"],
};

export const SCREEN_NAME: Record<HomeScreen, string> = {
  K1: "Kitchen",
  M1: "Tables",
  W1: "Service",
  A1: "Accounts",
};

export function canManageSessions(role: Me["role"]): boolean {
  return role === "Manager" || role === "SuperAdmin";
}

/** Setup screens in the top menu and the permission that opens each one (FR2.2: "Users" replaced "Kitchen access"). */
export const SETUP_NAV: readonly {
  to: "/m4" | "/m6" | "/m7" | "/m8" | "/m9";
  label: string;
  testId: string;
  permissions: readonly Permission[];
}[] = [
  { to: "/m4", label: "Menu", testId: "nav-m4", permissions: ["menu.manage"] },
  { to: "/m6", label: "Ingredients", testId: "nav-m6", permissions: ["menu.manage"] },
  { to: "/m7", label: "Table setup", testId: "nav-m7", permissions: ["tables.manage"] },
  { to: "/m8", label: "Shop", testId: "nav-m8", permissions: ["shop.manage"] },
  { to: "/m9", label: "Users", testId: "nav-m9", permissions: ["users.manage", "permissions.manage"] },
];

/** The setup screens this user's permissions open. Display only: the server checks every request again (FR1.4). */
export function visibleSetupNav(permissions: readonly string[]): typeof SETUP_NAV {
  return SETUP_NAV.filter((item) => item.permissions.some((p) => permissions.includes(p)));
}
