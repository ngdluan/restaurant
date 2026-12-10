import type { Clock } from "../clock.ts";

// NFR6.5: 5 failures within 1 minute lock the username for 1 minute. Bounded in-memory map.

export interface LimiterOptions {
  maxFailures?: number;
  windowMs?: number;
  lockMs?: number;
  maxEntries?: number;
}

interface Entry {
  failures: number[];
  lockedUntil: number;
}

export class LoginLimiter {
  private readonly entries = new Map<string, Entry>();
  private readonly maxFailures: number;
  private readonly windowMs: number;
  private readonly lockMs: number;
  readonly maxEntries: number;

  constructor(
    private readonly clock: Clock,
    options: LimiterOptions = {},
  ) {
    this.maxFailures = options.maxFailures ?? 5;
    this.windowMs = options.windowMs ?? 60_000;
    this.lockMs = options.lockMs ?? 60_000;
    this.maxEntries = options.maxEntries ?? 10_000;
  }

  private key(username: string): string {
    return username.trim().toLowerCase();
  }

  isLocked(username: string): boolean {
    const now = this.clock.now().getTime();
    const entry = this.entries.get(this.key(username));
    if (entry && entry.lockedUntil > now) return true;
    // Map full of locked entries: refuse new attempts until the next sweep (attack only).
    if (!entry && this.entries.size >= this.maxEntries && !this.evictOne(now)) return true;
    return false;
  }

  recordFailure(username: string): void {
    const now = this.clock.now().getTime();
    const key = this.key(username);
    let entry = this.entries.get(key);
    if (!entry) {
      if (this.entries.size >= this.maxEntries && !this.evictOne(now)) return;
      entry = { failures: [], lockedUntil: 0 };
      this.entries.set(key, entry);
    }
    entry.failures = entry.failures.filter((t) => now - t < this.windowMs);
    entry.failures.push(now);
    if (entry.failures.length >= this.maxFailures) {
      entry.lockedUntil = now + this.lockMs;
      entry.failures = [];
    }
  }

  recordSuccess(username: string): void {
    this.entries.delete(this.key(username));
  }

  /** Periodic sweep (every minute): drop entries with no recent failure and no active lock. */
  sweep(): void {
    const now = this.clock.now().getTime();
    for (const [key, entry] of this.entries) {
      const recent = entry.failures.some((t) => now - t < this.windowMs);
      if (!recent && entry.lockedUntil <= now) this.entries.delete(key);
    }
  }

  get size(): number {
    return this.entries.size;
  }

  /** Evict the oldest NOT-locked entry. Returns false when every entry is locked. */
  private evictOne(now: number): boolean {
    for (const [key, entry] of this.entries) {
      if (entry.lockedUntil <= now) {
        this.entries.delete(key);
        return true;
      }
    }
    return false;
  }
}
