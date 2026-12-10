import type { Dish } from "@app/contracts";

/**
 * BR22.1: one normalisation for the query AND the dish name: NFD, combining marks removed, "đ"/"Đ" -> "d",
 * lower case, trimmed, runs of white space collapsed to one space.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** A dish matches when its normalised name CONTAINS the normalised query (plain string compare, no regex). */
export function matchesQuery(name: string, query: string): boolean {
  const q = normalizeSearch(query);
  return q === "" || normalizeSearch(name).includes(q);
}

/**
 * The dishes to show: with a non-empty query the search runs over EVERY category (the chosen category is ignored,
 * BR22.1); otherwise the chosen category (or all of them) as before. Sold-out dishes stay in the result.
 */
export function visibleDishes(dishes: Dish[], category: string | null, query: string): Dish[] {
  if (normalizeSearch(query) !== "") return dishes.filter((d) => matchesQuery(d.name, query));
  return dishes.filter((d) => category === null || d.categoryId === category);
}
