import type { TogetherSuggestion } from "@app/contracts";
import type { Db } from "@app/db";
import { dish } from "@app/db/schema/menu-catalog";
import { inArray } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import * as menu from "../menu-catalog/index.ts";
import type { Ordering } from "../ordering/index.ts";
import type { SharedCart } from "../shared-cart/index.ts";
import type { TableSessions } from "../table-sessions/index.ts";

/** BR27.1: the sliding window of both calculations. */
export const WINDOW_DAYS = 30;
/** BR27.2: dishes carrying the Most Ordered label. */
export const MOST_ORDERED_LIMIT = 5;
/** BR28.2: suggestions next to the cart. */
export const TOGETHER_LIMIT = 3;
/** BR28.3: a dish needs at least this many shared orders to count as "often ordered together". */
export const MIN_SUPPORT = 2;
/** BR27.5: how long the Most Ordered result is kept in memory. */
export const CACHE_TTL_MS = 60_000;

const DAY_MS = 24 * 60 * 60 * 1000;

interface Ranked {
  dishId: string;
  score: number;
}

/**
 * Recommendations (C7, U7): counting in SQLite, no AI, no stored state. `mostOrdered` keeps its answer in memory for
 * 60 s (BR27.5); `together` depends on the cart and is computed on every call.
 */
export class Recommendations {
  private cache: { at: number; dishIds: string[] } | null = null;

  constructor(
    private readonly deps: { clock: Clock },
    private readonly ordering: Ordering,
    private readonly tableSessions: TableSessions,
    private readonly sharedCart: SharedCart,
  ) {}

  private since(): Date {
    return new Date(this.deps.clock.now().getTime() - WINDOW_DAYS * DAY_MS);
  }

  /** Highest score first, then the name key (alphabetical), then the id (BR27.2, BR28.2). */
  private rank(db: Db, rows: Ranked[], limit: number): string[] {
    if (rows.length === 0) return [];
    const keys = new Map(
      db
        .select({ dishId: dish.dishId, nameKey: dish.nameKey })
        .from(dish)
        .where(
          inArray(
            dish.dishId,
            rows.map((r) => r.dishId),
          ),
        )
        .all()
        .map((r) => [r.dishId, r.nameKey]),
    );
    const keyOf = (id: string) => keys.get(id) ?? "";
    return [...rows]
      .sort(
        (a, b) =>
          b.score - a.score ||
          keyOf(a.dishId).localeCompare(keyOf(b.dishId)) ||
          a.dishId.localeCompare(b.dishId),
      )
      .slice(0, limit)
      .map((r) => r.dishId);
  }

  /** BR27: the top dishes of the last 30 days among the dishes on sale; `cached` tells whether memory answered. */
  mostOrderedWithSource(db: Db): { dishIds: string[]; cached: boolean } {
    const now = this.deps.clock.now().getTime();
    if (this.cache && now - this.cache.at < CACHE_TTL_MS && now >= this.cache.at)
      return { dishIds: [...this.cache.dishIds], cached: true };
    const onSale = new Set(menu.listOnSale(db).dishes.map((d) => d.dishId));
    const rows = this.ordering
      .orderedQuantities(db, this.since())
      .filter((r) => r.quantity >= 1 && onSale.has(r.dishId))
      .map((r) => ({ dishId: r.dishId, score: r.quantity }));
    const dishIds = this.rank(db, rows, MOST_ORDERED_LIMIT);
    this.cache = { at: now, dishIds };
    return { dishIds: [...dishIds], cached: false };
  }

  mostOrdered(db: Db): string[] {
    return this.mostOrderedWithSource(db).dishIds;
  }

  /**
   * BR28: dishes that went into the same orders as the cart's dishes (at least MIN_SUPPORT orders), else Best Pick.
   * An unknown session is NOT_FOUND; a closed one answers an empty Best Pick result (BR28.5).
   */
  together(db: Db, sessionId: string): TogetherSuggestion {
    const session = this.tableSessions.getSession(db, sessionId);
    if (session.status !== "open") return { dishIds: [], source: "bestPick" };
    const cartDishIds = new Set(this.sharedCart.getCart(db, sessionId).lines.map((l) => l.dishId));
    const candidates = menu.listOnSale(db).dishes.filter((d) => !d.soldOut && !cartDishIds.has(d.dishId));
    const allowed = new Set(candidates.map((d) => d.dishId));
    const fromHistory = this.ordering
      .coOccurrence(db, [...cartDishIds], this.since())
      .filter((r) => r.count >= MIN_SUPPORT && allowed.has(r.dishId))
      .map((r) => ({ dishId: r.dishId, score: r.count }));
    if (fromHistory.length > 0)
      return { dishIds: this.rank(db, fromHistory, TOGETHER_LIMIT), source: "history" };
    const bestPicks = candidates.filter((d) => d.bestPick).map((d) => ({ dishId: d.dishId, score: 1 }));
    return { dishIds: this.rank(db, bestPicks, TOGETHER_LIMIT), source: "bestPick" };
  }
}
