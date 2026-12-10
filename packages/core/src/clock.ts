// Time source injected everywhere (NFR13.1). Stored instants are UTC ISO strings;
// "today" for the kitchen board is computed in Vietnam time (UTC+7, no DST).

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** Test clock with manual control. */
export class FakeClock implements Clock {
  private current: number;
  constructor(start: string | Date = "2026-12-08T02:00:00.000Z") {
    this.current = new Date(start).getTime();
  }
  now(): Date {
    return new Date(this.current);
  }
  set(at: string | Date): void {
    this.current = new Date(at).getTime();
  }
  advance(ms: number): void {
    this.current += ms;
  }
}

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function iso(date: Date): string {
  return date.toISOString();
}

/** 00:00 of the current Vietnam day, as a UTC instant. */
export function vnDayStart(now: Date): Date {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - VN_OFFSET_MS);
}

/** Display formatter in Vietnam time. */
export function formatVnTime(at: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at));
}
