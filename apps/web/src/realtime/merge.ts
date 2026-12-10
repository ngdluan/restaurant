// Pure merge logic for the realtime client (BR7.3, BR7.4). No DOM, no React: easy to test.
// Rules: events with seq <= the channel's seq are ignored (duplicates); a different epoch or a gap in seq means
// the server restarted or we missed events, and the server keeps no history, so the caller reloads the snapshot.
import type {
  BoardAccess,
  Cart,
  Channel,
  Envelope,
  KitchenChannelState,
  KitchenTicket,
  OrderItemView,
  SessionChannelState,
  Snapshot,
} from "@app/contracts";

export interface ChannelModel {
  seq: number;
  // Session, kitchen and staff channel states (see ChannelState in contracts).
  state: unknown;
}

/** What `dish.availability_changed` says about one dish (U3). Kept beside the channel states; a snapshot clears it. */
export interface DishFlags {
  soldOut: boolean;
  hidden: boolean;
}

export interface RealtimeModel {
  epoch: string | null;
  channels: Record<string, ChannelModel>;
  /** Latest availability per dish seen on the stream; the menu screens lay it over the menu they loaded. */
  availability?: Record<string, DishFlags>;
  /** How many snapshots the client has applied (U3): a rise means events may have been missed, so reload the menu. */
  loads?: number;
  /** Latest `kitchen.access_changed` seen on the kitchen channel (FR4.7); a new object tells K1 to re-read its switch. */
  access?: BoardAccess;
}

export const EMPTY_MODEL: RealtimeModel = { epoch: null, channels: {} };

export type EventOutcome = "applied" | "ignored" | "reload";

const ORDER: Record<string, number> = { New: 0, Cooking: 1, Ready: 2, Served: 3 };
const COLUMNS = ["New", "Cooking", "Ready", "Served"] as const;

/** Lowest status among non-cancelled items (BR6.3); null when everything is cancelled. */
export function ticketColumn(items: OrderItemView[]): (typeof COLUMNS)[number] | null {
  const live = items.filter((i) => i.status !== "Cancelled");
  if (live.length === 0) return null;
  const lowest = live.reduce((min, i) => ((ORDER[i.status] ?? 0) < (ORDER[min.status] ?? 0) ? i : min));
  return lowest.status as (typeof COLUMNS)[number];
}

export function subtotalOf(items: OrderItemView[]): number {
  return items.filter((i) => i.status !== "Cancelled").reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
}

/**
 * BR22.7: the ONE rule for taking an item that arrives from any source (event, History, details.item of a 409, the
 * kitchen board): the incoming item wins when its version is higher, or when the version is equal and its
 * cancelRevision is higher (a missing cancelRevision is 0). A cancel request changes the flag without a new item
 * version, so the pair (version, cancelRevision) is what orders two copies of the same item.
 */
export function isNewerItem(incoming: OrderItemView, current: OrderItemView): boolean {
  if (incoming.version !== current.version) return incoming.version > current.version;
  return (incoming.cancelRevision ?? 0) > (current.cancelRevision ?? 0);
}

/** The newer of two copies of one item (the current one when they are equal). */
export function newerItem(current: OrderItemView, incoming: OrderItemView): OrderItemView {
  return isNewerItem(incoming, current) ? incoming : current;
}

/** Put `incoming` into `items`: appended when unknown, replaced only when newer (BR22.7). Returns the same array if nothing changed. */
export function mergeItem(items: OrderItemView[], incoming: OrderItemView): OrderItemView[] {
  const index = items.findIndex((i) => i.orderItemId === incoming.orderItemId);
  if (index < 0) return [...items, incoming];
  const current = items[index];
  if (!current || !isNewerItem(incoming, current)) return items;
  const next = [...items];
  next[index] = incoming;
  return next;
}

function reduceSession(state: SessionChannelState, envelope: Envelope): SessionChannelState {
  switch (envelope.type) {
    case "cart.changed": {
      const cart = (envelope.data as { cart: Cart }).cart;
      return cart.version >= state.cart.version ? { ...state, cart } : state;
    }
    case "order.placed": {
      const placed = (envelope.data as { items: OrderItemView[] }).items;
      const items = placed.reduce(mergeItem, state.items);
      return { ...state, items, subtotal: subtotalOf(items) };
    }
    case "item.changed":
    case "cancel.requested":
    case "cancel.decided": {
      const items = mergeItem(state.items, (envelope.data as { item: OrderItemView }).item);
      return { ...state, items, subtotal: subtotalOf(items) };
    }
    case "session.closed":
      return { ...state, session: { ...state.session, status: "closed" } };
    default:
      return state;
  }
}

export function regroup(tickets: KitchenTicket[], items: OrderItemView[]): KitchenTicket[] {
  const byOrder = new Map<string, OrderItemView[]>();
  for (const t of tickets) byOrder.set(t.orderId, [...t.items]);
  const meta = new Map(tickets.map((t) => [t.orderId, t]));
  for (const item of items) {
    const list = byOrder.get(item.orderId) ?? [];
    byOrder.set(item.orderId, mergeItem(list, item));
    if (!meta.has(item.orderId)) {
      meta.set(item.orderId, {
        orderId: item.orderId,
        sessionId: item.sessionId,
        ticketLabel: item.ticketLabel,
        placedByLabel: item.placedByLabel,
        orderedAt: item.orderedAt,
        column: "New",
        items: [],
      });
    }
  }
  const out: KitchenTicket[] = [];
  for (const [orderId, all] of byOrder) {
    const base = meta.get(orderId);
    const column = ticketColumn(all);
    if (!base || !column) continue; // all cancelled: the ticket leaves K1
    out.push({ ...base, column, items: all.filter((i) => i.status !== "Cancelled") });
  }
  return out.sort(
    (a, b) => COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) || a.orderedAt.localeCompare(b.orderedAt),
  );
}

/**
 * FR6.1: tickets never carry cancelled items (regroup drops them), so an item that arrives as Cancelled is kept in
 * `cancelledToday` instead; the board shows the ones of today in "Rejected today". A cancelled item is final, so it
 * never has to leave the list because of a later event.
 */
function reduceKitchen(state: KitchenChannelState, envelope: Envelope): KitchenChannelState {
  const cancelled = state.cancelledToday ?? [];
  const take = (items: OrderItemView[]): KitchenChannelState => ({
    tickets: regroup(state.tickets, items),
    cancelledToday: items.filter((i) => i.status === "Cancelled").reduce(mergeItem, cancelled),
  });
  switch (envelope.type) {
    case "order.placed":
      return take((envelope.data as { items: OrderItemView[] }).items);
    case "item.changed":
    case "cancel.requested":
    case "cancel.decided":
      return take([(envelope.data as { item: OrderItemView }).item]);
    default:
      return state;
  }
}

/** Build a model from a snapshot, then apply the events buffered while it was loading (those with a newer seq). */
export function applySnapshot(snapshot: Snapshot, buffered: Envelope[] = []): RealtimeModel {
  const channels: Record<string, ChannelModel> = {};
  for (const [name, value] of Object.entries(snapshot.channels))
    channels[name] = { seq: value.seq, state: value.state };
  let model: RealtimeModel = { epoch: snapshot.epoch, channels };
  for (const envelope of buffered) {
    if (envelope.epoch !== snapshot.epoch) continue; // from another server run: the snapshot is newer
    model = applyEvent(model, envelope).model;
  }
  return model;
}

/**
 * Apply one event. `ignored`: duplicate or channel not tracked. `reload`: another epoch, a gap in seq, or a
 * channel whose state is simpler to reload (staff). `applied`: the model changed.
 */
export function applyEvent(
  model: RealtimeModel,
  envelope: Envelope,
): { model: RealtimeModel; outcome: EventOutcome } {
  if (model.epoch !== null && envelope.epoch !== model.epoch) return { model, outcome: "reload" };
  const channel = model.channels[envelope.channel as Channel];
  if (!channel) return { model, outcome: "ignored" };
  if (envelope.seq <= channel.seq) return { model, outcome: "ignored" };
  if (envelope.seq > channel.seq + 1) return { model, outcome: "reload" }; // missed an event
  let state: unknown;
  if (envelope.channel === "kitchen") state = reduceKitchen(channel.state as KitchenChannelState, envelope);
  else if (envelope.channel.startsWith("session:"))
    state = reduceSession(channel.state as SessionChannelState, envelope);
  else
    return {
      model: {
        ...model,
        channels: { ...model.channels, [envelope.channel]: { ...channel, seq: envelope.seq } },
      },
      outcome: "reload",
    };
  const next: RealtimeModel = {
    ...model,
    channels: { ...model.channels, [envelope.channel]: { seq: envelope.seq, state } },
  };
  if (envelope.type === "dish.availability_changed") {
    const { dishId, soldOut, hidden } = envelope.data as {
      dishId: string;
      soldOut: boolean;
      hidden: boolean;
    };
    next.availability = { ...model.availability, [dishId]: { soldOut, hidden } };
  }
  if (envelope.type === "kitchen.access_changed" && envelope.channel === "kitchen")
    next.access = { ...(envelope.data as { access: BoardAccess }).access };
  return { model: next, outcome: "applied" };
}
