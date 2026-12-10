import type { HomeScreen, Me } from "@app/contracts";
import { createContext, useContext } from "react";

export const StaffContext = createContext<Me | null>(null);

export function useStaff(): Me {
  const me = useContext(StaffContext);
  if (!me) throw new Error("useStaff must be used inside the staff layout");
  return me;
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
