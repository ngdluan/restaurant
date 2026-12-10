// In-memory limits of the assistant (BR30.3, BR30.4). A restart forgets them, which is fine: they only protect cost.
import type { Clock } from "../clock.ts";

export const WINDOW_MS = 10 * 60 * 1000;
export const WINDOW_LIMIT = 20;
export const MAX_INFLIGHT = 4;

export type WindowDecision = { ok: true } | { ok: false; retryAfterSeconds: number };

/** Sliding window: at most `limit` stamps in the last `windowMs`, per key, using the injected Clock. */
export class SlidingWindowLimiter {
  private readonly stamps = new Map<string, number[]>();
  private sweepAt = 0;

  constructor(
    private readonly clock: Clock,
    private readonly limit = WINDOW_LIMIT,
    private readonly windowMs = WINDOW_MS,
  ) {}

  /** Counts one question for `key` or refuses it (the refusal does not count). */
  hit(key: string): WindowDecision {
    const now = this.clock.now().getTime();
    this.sweep(now);
    const live = (this.stamps.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (live.length >= this.limit) {
      this.stamps.set(key, live);
      const oldest = live[0] ?? now;
      return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)) };
    }
    live.push(now);
    this.stamps.set(key, live);
    return { ok: true };
  }

  /** Number of keys still held (tests; the map is swept once per window). */
  get size(): number {
    return this.stamps.size;
  }

  private sweep(now: number): void {
    if (now < this.sweepAt) return;
    this.sweepAt = now + this.windowMs;
    for (const [key, list] of this.stamps) {
      if (list.every((t) => now - t >= this.windowMs)) this.stamps.delete(key);
    }
  }
}

/** One question at a time per key, and at most `max` in flight in the whole process. */
export class InflightGate {
  private readonly keys = new Set<string>();

  constructor(private readonly max = MAX_INFLIGHT) {}

  /** A release function, or null when the key is busy or the process is full. The release is idempotent. */
  acquire(key: string): (() => void) | null {
    if (this.keys.has(key) || this.keys.size >= this.max) return null;
    this.keys.add(key);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.keys.delete(key);
    };
  }

  get inflight(): number {
    return this.keys.size;
  }
}
