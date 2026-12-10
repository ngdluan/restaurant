import { describe, expect, test } from "bun:test";
import type { Envelope, KitchenChannelState, KitchenTicket, OrderItemView } from "@app/contracts";
import { boardItems } from "../src/lib/kitchen.ts";
import { applyEvent, applySnapshot } from "../src/realtime/merge.ts";

// 2026-12-09 08:00 UTC = 15:00 Vietnam time; the Vietnam day started at 2026-12-08 17:00 UTC.
const NOW = Date.parse("2026-12-09T08:00:00.000Z");

const item = (id: string, over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: id,
  orderId: "o1",
  sessionId: "s1",
  dishName: `Dish ${id}`,
  unitPrice: 1000,
  imageUrl: null,
  quantity: 1,
  note: "",
  status: "New",
  version: 1,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "T1",
  orderedAt: "2026-12-09T03:00:00.000Z",
  statusChangedAt: "2026-12-09T03:00:00.000Z",
  lastCancelDecision: null,
  cancelRevision: 0,
  ...over,
});
const ticket = (orderId: string, items: OrderItemView[]): KitchenTicket => ({
  orderId,
  sessionId: "s1",
  ticketLabel: "T1",
  placedByLabel: "by guest",
  orderedAt: items[0]?.orderedAt ?? "",
  column: "New",
  items,
});
const ids = (list: OrderItemView[]) => list.map((i) => i.orderItemId);

describe("kitchen board: flat item lists (FR1)", () => {
  test("FR1.1 FR1.2 items are flat per column, oldest order first, one order keeps orderItemId order", () => {
    const tickets = [
      // A later order that is first in the array: order of tickets must not matter.
      ticket("o2", [item("d", { orderId: "o2", orderedAt: "2026-12-09T05:00:00.000Z" })]),
      ticket("o1", [
        item("b", { orderedAt: "2026-12-09T03:00:00.000Z" }),
        item("a", { orderedAt: "2026-12-09T03:00:00.000Z" }),
        item("c", { orderedAt: "2026-12-09T04:00:00.000Z", status: "Cooking" }),
      ]),
    ];
    const columns = boardItems(tickets, NOW);
    expect(ids(columns.New)).toEqual(["a", "b", "d"]);
    expect(ids(columns.Cooking)).toEqual(["c"]);
    expect(columns.Ready).toEqual([]);
  });

  test("FR1.2 an item sits in the column of its own status even when its order has mixed statuses; Cancelled never shows", () => {
    const columns = boardItems(
      [
        ticket("o1", [
          item("a", { status: "Ready" }),
          item("b", { status: "New" }),
          item("x", { status: "Cancelled" }),
        ]),
      ],
      NOW,
    );
    expect(ids(columns.Ready)).toEqual(["a"]);
    expect(ids(columns.New)).toEqual(["b"]);
    // a cancelled item is in none of the four status columns (it is only in "Rejected today", FR6)
    for (const column of ["New", "Cooking", "Ready", "Served"] as const)
      expect(ids(columns[column])).not.toContain("x");
  });

  test("FR1.3 Served shows only items served today (Vietnam time), latest change first", () => {
    const columns = boardItems(
      [
        ticket("o1", [
          item("old", { status: "Served", statusChangedAt: "2026-12-08T16:59:00.000Z" }), // 23:59 yesterday in VN
          item("first", { status: "Served", statusChangedAt: "2026-12-08T17:01:00.000Z" }), // 00:01 today in VN
          item("last", { status: "Served", statusChangedAt: "2026-12-09T06:00:00.000Z" }),
        ]),
      ],
      NOW,
    );
    expect(ids(columns.Served)).toEqual(["last", "first"]);
  });

  test("FR1.4 after a reconnect the same item is neither lost nor doubled: an old copy is ignored, a replayed event changes nothing", () => {
    const base = item("a", { version: 2, status: "Cooking" });
    const snapshot = applySnapshot({
      epoch: "e1",
      channels: { kitchen: { seq: 5, state: { tickets: [ticket("o1", [base])] } } },
    });
    const event = (seq: number, data: OrderItemView): Envelope =>
      ({
        epoch: "e1",
        channel: "kitchen",
        seq,
        type: "item.changed",
        data: { item: data },
      }) as unknown as Envelope;
    const stateOf = (m: typeof snapshot) => m.channels.kitchen?.state as KitchenChannelState;
    // seq 5 was already in the snapshot: ignored. seq 6 is the next one.
    const replay = applyEvent(snapshot, event(5, item("a", { version: 1 })));
    expect(replay.outcome).toBe("ignored");
    const next = applyEvent(snapshot, event(6, item("a", { version: 3, status: "Ready" })));
    const again = applyEvent(next.model, event(6, item("a", { version: 3, status: "Ready" })));
    expect(again.outcome).toBe("ignored");
    const columns = boardItems(stateOf(again.model).tickets, NOW);
    expect(ids(columns.Ready)).toEqual(["a"]);
    expect(ids(columns.Cooking)).toEqual([]);
  });

  test("FR4.7 a kitchen.access_changed event is remembered on the model so K1 re-reads its switch", () => {
    const snapshot = applySnapshot({
      epoch: "e1",
      channels: { kitchen: { seq: 1, state: { tickets: [] } } },
    });
    const access = { Waiter: false, Kitchen: true, Manager: true, SuperAdmin: true };
    const { model, outcome } = applyEvent(snapshot, {
      epoch: "e1",
      channel: "kitchen",
      seq: 2,
      type: "kitchen.access_changed",
      data: { access },
    } as unknown as Envelope);
    expect(outcome).toBe("applied");
    expect(model.access).toEqual(access);
    expect(model.access).not.toBe(access);
  });
});
