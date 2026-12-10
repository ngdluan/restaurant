import { describe, expect, test } from "bun:test";
import type { Envelope, KitchenChannelState, KitchenTicket, OrderItemView } from "@app/contracts";
import { boardItems } from "../src/lib/kitchen.ts";
import { applyEvent, applySnapshot } from "../src/realtime/merge.ts";

const NOW = Date.parse("2026-12-09T08:00:00.000Z");
const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 30000,
  imageUrl: null,
  quantity: 1,
  note: "",
  status: "Cooking",
  version: 2,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "1-A",
  orderedAt: "2026-12-09T03:00:00.000Z",
  statusChangedAt: "2026-12-09T03:01:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});
const ticket = (items: OrderItemView[]): KitchenTicket => ({
  orderId: "o1",
  sessionId: "s1",
  ticketLabel: "1-A",
  placedByLabel: "by guest",
  orderedAt: "2026-12-09T03:00:00.000Z",
  column: "Cooking",
  items,
});
const model = (state: KitchenChannelState) =>
  applySnapshot({ epoch: "e1", channels: { kitchen: { seq: 1, state } } });
const event = (type: string, seq: number, data: unknown): Envelope =>
  ({ epoch: "e1", channel: "kitchen", seq, type, data }) as unknown as Envelope;
const stateOf = (m: ReturnType<typeof model>) => m.channels.kitchen?.state as KitchenChannelState;

describe("FR6.1 cancelled items reach the web", () => {
  test("an approved cancel leaves its ticket and appears in cancelledToday, once, even after cancel.decided", () => {
    const base = model({
      tickets: [ticket([item(), item({ orderItemId: "i2" })])],
      cancelledToday: [],
    });
    const gone = item({ status: "Cancelled", version: 3, statusChangedAt: "2026-12-09T04:00:00.000Z" });
    const first = applyEvent(base, event("item.changed", 2, { item: gone })).model;
    expect(stateOf(first).tickets[0]?.items.map((i) => i.orderItemId)).toEqual(["i2"]);
    expect(stateOf(first).cancelledToday?.map((i) => i.orderItemId)).toEqual(["i1"]);
    const second = applyEvent(first, event("cancel.decided", 3, { item: gone, decision: "approved" })).model;
    expect(stateOf(second).cancelledToday).toHaveLength(1);
  });

  test("NFR: after the cancel the item is not in New, Cooking or Ready, only in Rejected", () => {
    const gone = item({ status: "Cancelled", version: 3, statusChangedAt: "2026-12-09T04:00:00.000Z" });
    const next = applyEvent(
      model({ tickets: [ticket([item()])], cancelledToday: [] }),
      event("item.changed", 2, { item: gone }),
    ).model;
    const { tickets, cancelledToday } = stateOf(next);
    const columns = boardItems(tickets, NOW, cancelledToday);
    for (const c of ["New", "Cooking", "Ready", "Served"] as const) expect(columns[c]).toEqual([]);
    expect(columns.Rejected.map((i) => i.orderItemId)).toEqual(["i1"]);
  });

  test("a snapshot that already lists cancelled items keeps them, and a state without the field still merges", () => {
    const old = item({
      orderItemId: "old",
      status: "Cancelled",
      statusChangedAt: "2026-12-09T02:00:00.000Z",
    });
    const withList = model({ tickets: [], cancelledToday: [old] });
    expect(boardItems([], NOW, stateOf(withList).cancelledToday).Rejected.map((i) => i.orderItemId)).toEqual([
      "old",
    ]);
    const legacy = model({ tickets: [ticket([item()])] });
    const gone = item({ status: "Cancelled", version: 3 });
    expect(
      stateOf(applyEvent(legacy, event("item.changed", 2, { item: gone })).model).cancelledToday,
    ).toHaveLength(1);
  });

  test("an item that is only moved on (not cancelled) never enters cancelledToday", () => {
    const next = applyEvent(
      model({ tickets: [ticket([item()])], cancelledToday: [] }),
      event("item.changed", 2, { item: item({ status: "Ready", version: 3 }) }),
    ).model;
    expect(stateOf(next).cancelledToday).toEqual([]);
  });
});
