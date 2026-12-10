// U7: recommendation hooks and helpers for C1 and C3. A recommendation never shows an error and never blocks
// ordering: every failure (network, 5xx, a body of the wrong shape) reads as "no suggestions" (BR29.3).
import type { Dish, Menu, MostOrdered, TogetherSuggestion } from "@app/contracts";
import { useEffect, useState } from "react";
import { api } from "./api.ts";
import { useGuest } from "./guest.ts";

/** "Suggested for you" holds at most this many dishes (BR29.1). */
export const SUGGESTED_LIMIT = 6;
/** C3 asks again this long after the last cart change, so a burst of changes makes one call (BR29.2). */
export const TOGETHER_DELAY_MS = 300;

function isIds(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

/** GET that turns every failure into null: no banner, no retry (BR29.3). */
export async function fetchSafely<T>(path: string, accept: (body: unknown) => T | null): Promise<T | null> {
  try {
    return accept(await api<unknown>("GET", path));
  } catch {
    return null;
  }
}

export const acceptMostOrdered = (body: unknown): string[] | null => {
  const ids = (body as Partial<MostOrdered> | null)?.dishIds;
  return isIds(ids) ? ids : null;
};

export const acceptTogether = (body: unknown): TogetherSuggestion | null => {
  const b = body as Partial<TogetherSuggestion> | null;
  if (!b || !isIds(b.dishIds)) return null;
  return { dishIds: b.dishIds, source: b.source === "history" ? "history" : "bestPick" };
};

/**
 * BR29.1: Best Pick dishes first (by name), then the Most Ordered ones in rank order; each dish once, Sold out left
 * out, at most 6. Computed here from the menu already loaded; there is no route for it.
 */
export function suggestedForYou(menu: Menu | null, mostOrderedIds: readonly string[]): Dish[] {
  if (!menu) return [];
  const byId = new Map(menu.dishes.map((d) => [d.dishId, d]));
  const picks = menu.dishes.filter((d) => d.bestPick).sort((a, b) => a.name.localeCompare(b.name));
  const ordered = mostOrderedIds.map((id) => byId.get(id)).filter((d): d is Dish => d !== undefined);
  const seen = new Set<string>();
  const out: Dish[] = [];
  for (const d of [...picks, ...ordered]) {
    if (d.soldOut || seen.has(d.dishId)) continue;
    seen.add(d.dishId);
    out.push(d);
  }
  return out.slice(0, SUGGESTED_LIMIT);
}

/** The dishes behind the ids, in the order of the ids; an id the menu does not know is left out (frontend-components). */
export function dishesFor(menuDishes: readonly Dish[] | undefined, ids: readonly string[]): Dish[] {
  const byId = new Map((menuDishes ?? []).map((d) => [d.dishId, d]));
  return ids.map((id) => byId.get(id)).filter((d): d is Dish => d !== undefined && !d.soldOut);
}

/** Effect key of Most Ordered: constant for the first snapshot, then one value per later snapshot. */
export function reloadKey(loads: number): number {
  return Math.max(1, loads);
}

/** Most Ordered ids for C1: read once on opening and again after a new snapshot; [] while loading, on error, or off. */
export function useMostOrdered(): string[] {
  const guest = useGuest();
  const [ids, setIds] = useState<string[]>([]);
  // The first snapshot (loads 0 -> 1) is not a reload; every later one is (shouldReloadForSnapshot), so the key
  // stays 1 until loads reaches 2.
  const key = reloadKey(guest.loads);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` is the trigger: the first mount, then each reload.
  useEffect(() => {
    let cancelled = false;
    void fetchSafely("/recommendations/most-ordered", acceptMostOrdered).then((result) => {
      if (!cancelled) setIds(result ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return ids;
}

/**
 * Suggestions for the cart on C3: asked when the cart has a dish, 300 ms after each version change; an answer that
 * arrives after a newer question is dropped. null when there is nothing to show.
 */
export function useTogether(
  sessionId: string,
  cartVersion: number | undefined,
  hasLines: boolean,
): TogetherSuggestion | null {
  const [suggestion, setSuggestion] = useState<TogetherSuggestion | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new cart version is what asks again.
  useEffect(() => {
    if (!hasLines) {
      setSuggestion(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void fetchSafely(`/sessions/${sessionId}/recommendations/together`, acceptTogether).then((result) => {
        if (!cancelled) setSuggestion(result);
      });
    }, TOGETHER_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, cartVersion, hasLines]);
  return suggestion;
}
