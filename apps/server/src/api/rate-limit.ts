import { DomainError } from "@app/contracts";
import type { Clock } from "@app/core";

/**
 * Write-rate ceiling (NFR6.26, NFR14.20): fixed one-minute windows kept in memory per key. It guards the server
 * against a runaway client; it is not a business rule, so no business limit (Q4, Q6) is hidden in it.
 * A restart forgets the counters, which is fine for a ceiling.
 */
export const WRITES_PER_MINUTE = 120;
export const JOIN_CODES_PER_MINUTE = 10;
/** Looking up a short code (typed by hand, so guessable in principle): ceiling for the whole server per minute. */
export const SHORT_CODE_LOOKUPS_PER_MINUTE = 30;
/** U5 (NFR6.32): ceiling of the item status-change group, per staff account per minute. */
export const ITEM_STATUS_PER_MINUTE = 240;
/** The routes of that group: they count against `item-status:<account>` instead of the general write key. */
export const ITEM_STATUS_OPS: ReadonlySet<string> = new Set([
  "POST /items/{orderItemId}/advance",
  "POST /items/{orderItemId}/revert",
  "POST /items/{orderItemId}/remake",
  "POST /cancel-requests/{cancelRequestId}/decision",
]);
const WINDOW_MS = 60_000;

interface Counter {
  windowStart: number;
  count: number;
  /** Window in which a "rate_limited" log line was already written for this key. */
  loggedWindow: number;
}

export interface RateDecision {
  ok: boolean;
  /** Whole seconds until the window ends (the `Retry-After` header). */
  retryAfterSeconds: number;
  /** True for the first refusal of a key in a window: write ONE log line, not one per refused request. */
  shouldLog: boolean;
}

export class RateLimiter {
  private readonly counters = new Map<string, Counter>();
  private sweepAt = 0;

  constructor(private readonly clock: Clock) {}

  get size(): number {
    return this.counters.size;
  }

  /** Count one request against `key` and decide. `limit` requests are allowed per window. */
  hit(key: string, limit: number): RateDecision {
    const now = this.clock.now().getTime();
    this.sweep(now);
    const windowStart = now - (now % WINDOW_MS);
    let counter = this.counters.get(key);
    if (!counter || counter.windowStart !== windowStart) {
      counter = { windowStart, count: 0, loggedWindow: counter?.loggedWindow ?? -1 };
      this.counters.set(key, counter);
    }
    counter.count += 1;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowStart + WINDOW_MS - now) / 1000));
    if (counter.count <= limit) return { ok: true, retryAfterSeconds, shouldLog: false };
    const shouldLog = counter.loggedWindow !== windowStart;
    counter.loggedWindow = windowStart;
    return { ok: false, retryAfterSeconds, shouldLog };
  }

  /** Drop the keys of finished windows, at most once a minute, so memory stays bounded. */
  private sweep(now: number): void {
    if (now < this.sweepAt) return;
    this.sweepAt = now + WINDOW_MS;
    for (const [key, counter] of this.counters)
      if (counter.windowStart + WINDOW_MS <= now) this.counters.delete(key);
  }
}

/** The error ApiLayer turns into 429 with a `Retry-After` header. */
export function rateLimited(retryAfterSeconds: number): DomainError {
  return new DomainError("RATE_LIMITED", { retryAfterSeconds });
}
