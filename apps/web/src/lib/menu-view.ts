import type { Menu } from "@app/contracts";
import { useEffect, useRef } from "react";
import type { RealtimeStatus } from "../realtime/client.ts";
import type { DishFlags } from "../realtime/merge.ts";
import { api } from "./api.ts";
import { useGuest } from "./guest.ts";
import { useAsync } from "./hooks.ts";

/**
 * Lays the availability seen on the stream over a menu that was loaded earlier: a hidden dish leaves the menu, a
 * sold-out one stays and is marked (BR15.5, AC1.4.4). A dish that is not in the map is left as loaded.
 */
export function applyAvailability(menu: Menu, flags: Record<string, DishFlags>): Menu {
  const dishes = menu.dishes
    .filter((d) => !flags[d.dishId]?.hidden)
    .map((d) => {
      const f = flags[d.dishId];
      return f && f.soldOut !== d.soldOut ? { ...d, soldOut: f.soldOut } : d;
    });
  return { ...menu, dishes };
}

/**
 * True when the stream is live again after it was lost. The events missed meanwhile are not replayed (the server
 * keeps no history), so the menu is read again. The first connection is not a reconnect.
 */
export function shouldReloadMenu(
  previous: RealtimeStatus | null,
  next: RealtimeStatus,
  seenLive: boolean,
): boolean {
  return next === "live" && seenLive && previous !== null && previous !== "live";
}

/**
 * True when a snapshot was applied after the first one (reconnect, or a gap in seq): events may have been missed and
 * the client dropped its availability flags, so the menu is read again and what it returns replaces them.
 */
export function shouldReloadForSnapshot(previousLoads: number, loads: number): boolean {
  return previousLoads >= 1 && loads > previousLoads;
}

/** The menu for the guest screens: loaded over HTTP, kept current by the session channel, reloaded on a new snapshot. */
export function useLiveMenu() {
  const guest = useGuest();
  const menu = useAsync(() => api<Menu>("GET", "/menu"), "menu");
  const previousLoads = useRef(0);
  const { reload } = menu;
  useEffect(() => {
    if (shouldReloadForSnapshot(previousLoads.current, guest.loads)) reload();
    previousLoads.current = guest.loads;
  }, [guest.loads, reload]);
  // A dish shown again (hidden lifted) that this menu never loaded: read the menu again, once per such dish.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!menu.data) return;
    const known = new Set(menu.data.dishes.map((d) => d.dishId));
    const missing = Object.entries(guest.availability).filter(
      ([id, f]) => !f.hidden && !known.has(id) && !asked.current.has(id),
    );
    if (missing.length === 0) return;
    for (const [id] of missing) asked.current.add(id);
    reload();
  }, [guest.availability, menu.data, reload]);
  const data = menu.data ? applyAvailability(menu.data, guest.availability) : null;
  return { ...menu, data };
}
