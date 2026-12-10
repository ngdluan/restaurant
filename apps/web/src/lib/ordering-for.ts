// OrderingFor (entities.md): which session the staff member is ordering for. A tab's own state, kept in sessionStorage;
// it is never sent to the server as an identity (the server takes the person from the staff cookie, BR26.9).
import type { SessionSummary } from "@app/contracts";

export interface OrderingFor {
  sessionId: string;
  label: string;
  tableName: string;
}

const KEY = "ordering.for";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function saveOrderingFor(value: OrderingFor, store: Store = sessionStorage): void {
  store.setItem(KEY, JSON.stringify(value));
}

export function clearOrderingFor(store: Store = sessionStorage): void {
  store.removeItem(KEY);
}

export function loadOrderingFor(store: Store = sessionStorage): OrderingFor | null {
  const raw = store.getItem(KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<OrderingFor>;
    return typeof value.sessionId === "string" &&
      typeof value.label === "string" &&
      typeof value.tableName === "string"
      ? { sessionId: value.sessionId, label: value.label, tableName: value.tableName }
      : null;
  } catch {
    return null;
  }
}

export function orderingForOf(summary: SessionSummary): OrderingFor {
  return { sessionId: summary.session.sessionId, label: summary.session.label, tableName: summary.tableName };
}

/** The sticky bar text: "Ordering for Table 1 - 1-A". */
export function orderingBarText(value: OrderingFor): string {
  return `Ordering for Table ${value.tableName} - ${value.label}`;
}

/** BR26.9: it stops being valid when its session is no longer in the open sessions. `null` list = not loaded yet. */
export function stillOpen(value: OrderingFor, sessions: SessionSummary[] | null): boolean {
  return sessions === null || sessions.some((s) => s.session.sessionId === value.sessionId);
}
