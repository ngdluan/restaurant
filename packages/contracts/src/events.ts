import type { BoardAccess, Cart, OrderItemView } from "./schemas.ts";

/**
 * C9 SSE events (AsyncAPI in contract-summary.md). Fields are only ever added.
 * U1 addition: the `ping` heartbeat is a NAMED event (EventSource does not surface comment lines),
 * sent every 15 s without id/seq (performance-design.md).
 */
export const PING_EVENT = "ping";
export const PING_INTERVAL_MS = 15_000;
export const CLIENT_HEARTBEAT_TIMEOUT_MS = 30_000;

export type Channel = "kitchen" | "staff" | `session:${string}`;

export interface EventPayloads {
  "session.opened": { sessionId: string; tableId: string; label: string };
  "session.closed": { sessionId: string; reason: "checkout" };
  "cart.changed": { sessionId: string; cart: Cart };
  "order.placed": { sessionId: string; orderId: string; items: OrderItemView[] };
  "item.changed": { item: OrderItemView };
  "cancel.requested": { cancelRequestId: string; item: OrderItemView };
  "cancel.decided": {
    cancelRequestId: string;
    decision: "approved" | "rejected" | "expired" | "superseded" | "withdrawn" | "closed";
    item: OrderItemView;
  };
  "dish.availability_changed": { dishId: string; soldOut: boolean; hidden: boolean };
  /** FR4.7: the per-role kitchen board switches changed; open boards re-read their own switch. */
  "kitchen.access_changed": { access: BoardAccess };
  /**
   * U2 (BR11.5, NFR5.2): a staff account was locked, had its password reset or changed role. Names NO channel:
   * it is never sent to a client; Realtime uses it to re-check that account's open streams after the commit.
   */
  AccountAccessChanged: { staffAccountId: string };
}

export type EventType = keyof EventPayloads;

/** What a block registers into `tx`; the bus fans it out to channels after the outermost commit. */
export interface DomainEvent<T extends EventType = EventType> {
  type: T;
  channels: Channel[];
  data: EventPayloads[T];
}

/** Wire envelope: one per channel, carrying that channel's seq. */
export interface Envelope<T extends EventType = EventType> {
  epoch: string;
  seq: number;
  channel: Channel;
  type: T;
  at: string;
  data: EventPayloads[T];
}

export function sessionChannel(sessionId: string): Channel {
  return `session:${sessionId}`;
}

export function parseChannel(raw: string): Channel | null {
  if (raw === "kitchen" || raw === "staff") return raw;
  if (/^session:[0-9A-Za-z]{1,64}$/.test(raw)) return raw as Channel;
  return null;
}
