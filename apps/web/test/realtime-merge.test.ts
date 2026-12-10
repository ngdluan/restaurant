import { describe, expect, test } from "bun:test";
import type {
  Cart,
  Envelope,
  EventType,
  KitchenChannelState,
  OrderItemView,
  SessionChannelState,
  Snapshot,
} from "@app/contracts";
import {
  BACKOFF_MS,
  backoffMs,
  type ClientDeps,
  type EventSourceLike,
  RealtimeClient,
  type RealtimeStatus,
  type SnapshotResult,
  shouldStopReconnecting,
} from "../src/realtime/client.ts";
import { applyEvent, applySnapshot, type RealtimeModel } from "../src/realtime/merge.ts";

const EPOCH = "epoch-1";
const SESSION = "session:s1";

function item(id: string, status: OrderItemView["status"], version = 1, orderId = "o1"): OrderItemView {
  return {
    orderItemId: id,
    orderId,
    sessionId: "s1",
    dishName: `Dish ${id}`,
    unitPrice: 50000,
    imageUrl: null,
    quantity: 2,
    note: "",
    status,
    version,
    cancelRequested: false,
    takeAway: false,
    remakeCount: 0,
    placedByLabel: "by guest",
    ticketLabel: "1-A",
    orderedAt: "2026-12-08T02:00:00.000Z",
    statusChangedAt: "2026-12-08T02:00:00.000Z",
  };
}

const cart = (version: number, lines = 0): Cart => ({
  sessionId: "s1",
  version,
  lines: Array.from({ length: lines }, (_, i) => ({
    cartLineId: `l${i}`,
    dishId: "d",
    dishName: "Dish",
    unitPrice: 1000,
    quantity: 1,
    note: "",
    addedBy: { kind: "device" as const, label: "Guest 1" },
  })),
});

function envelope<T extends EventType>(
  channel: string,
  seq: number,
  type: T,
  data: unknown,
  epoch = EPOCH,
): Envelope {
  return { epoch, seq, channel, type, at: "2026-12-08T02:00:00.000Z", data } as Envelope;
}

function snapshot(seq: number, extra: Partial<Snapshot["channels"]> = {}, epoch = EPOCH): Snapshot {
  const session: SessionChannelState = {
    session: {
      sessionId: "s1",
      tableId: "t1",
      label: "1-A",
      status: "open",
      openedAt: "2026-12-08T02:00:00.000Z",
    },
    cart: cart(seq),
    items: [],
    subtotal: 0,
  };
  const kitchen: KitchenChannelState = { tickets: [] };
  return {
    epoch,
    channels: { [SESSION]: { seq, state: session }, kitchen: { seq: 0, state: kitchen }, ...extra },
  };
}

const sessionState = (m: RealtimeModel) => m.channels[SESSION]?.state as SessionChannelState;
const kitchenState = (m: RealtimeModel) => m.channels.kitchen?.state as KitchenChannelState;

// ---------- fakes for the client ----------

class FakeSource implements EventSourceLike {
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  private listeners = new Map<string, ((e: { data: string }) => void)[]>();
  addEventListener(type: string, listener: (e: { data: string }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.();
  }
  emit(env: Envelope) {
    for (const l of this.listeners.get(env.type) ?? []) l({ data: JSON.stringify(env) });
  }
  ping() {
    for (const l of this.listeners.get("ping") ?? []) l({ data: "{}" });
  }
}

function harness(results: SnapshotResult[]) {
  const sources: FakeSource[] = [];
  const timers: { fn: () => void; ms: number; id: number; cleared: boolean }[] = [];
  const statuses: { status: RealtimeStatus; reason?: string }[] = [];
  let calls = 0;
  const deps: ClientDeps = {
    channels: [SESSION, "kitchen"],
    createEventSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    fetchSnapshot: async () => {
      const result = results[Math.min(calls, results.length - 1)] ?? { status: 0 };
      calls++;
      return result;
    },
    setTimer: (fn, ms) => {
      const timer = { fn, ms, id: timers.length, cleared: false };
      timers.push(timer);
      return timer.id;
    },
    clearTimer: (id) => {
      const timer = timers[id as number];
      if (timer) timer.cleared = true;
    },
    onModel: () => {},
    onStatus: (status, reason) => statuses.push({ status, ...(reason ? { reason } : {}) }),
  };
  const client = new RealtimeClient(deps);
  const retryTimers = () => timers.filter((t) => t.ms !== 30_000 && !t.cleared);
  return { client, sources, timers, statuses, retryTimers, calls: () => calls };
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("U1 realtime merge", () => {
  test("BR7.3 duplicate and older events are dropped; events covered by the snapshot are skipped after a reconnect", () => {
    let model = applySnapshot(snapshot(5));
    const dup = envelope(SESSION, 6, "cart.changed", { sessionId: "s1", cart: cart(6, 1) });
    const first = applyEvent(model, dup);
    expect(first.outcome).toBe("applied");
    model = first.model;
    expect(sessionState(model).cart.lines).toHaveLength(1);
    const second = applyEvent(model, dup);
    expect(second.outcome).toBe("ignored");
    expect(second.model).toBe(model);
    expect(
      applyEvent(model, envelope(SESSION, 3, "cart.changed", { sessionId: "s1", cart: cart(3) })).outcome,
    ).toBe("ignored");
    // Reconnect: events 4..7 were buffered while the snapshot (seq 5) loaded; only 6 and 7 are new.
    const buffered = [4, 5, 6, 7].map((seq) =>
      envelope(SESSION, seq, "cart.changed", { sessionId: "s1", cart: cart(seq, seq) }),
    );
    const rebuilt = applySnapshot(snapshot(5), buffered);
    expect(rebuilt.channels[SESSION]?.seq).toBe(7);
    expect(sessionState(rebuilt).cart.lines).toHaveLength(7);
  });

  test("BR7.3 NFR3.2 an order that arrives twice (stream + snapshot) shows once on the kitchen board", () => {
    const o1 = [item("i1", "New"), item("i2", "New")];
    const placed = envelope("kitchen", 1, "order.placed", { sessionId: "s1", orderId: "o1", items: o1 });
    let model = applySnapshot(snapshot(0));
    model = applyEvent(model, placed).model;
    expect(kitchenState(model).tickets).toHaveLength(1);
    // The same order is in a later snapshot AND replayed from the buffer: still one ticket.
    const snap = snapshot(0, {
      kitchen: {
        seq: 1,
        state: {
          tickets: [
            {
              orderId: "o1",
              sessionId: "s1",
              ticketLabel: "1-A",
              placedByLabel: "by guest",
              orderedAt: "x",
              column: "New",
              items: o1,
            },
          ],
        },
      },
    });
    const rebuilt = applySnapshot(snap, [placed]);
    expect(kitchenState(rebuilt).tickets).toHaveLength(1);
    expect(kitchenState(rebuilt).tickets[0]?.items).toHaveLength(2);
    expect(applyEvent(rebuilt, placed).outcome).toBe("ignored");
  });

  test("BR6.3 events move items between columns and cancelled items leave K1", () => {
    let model = applySnapshot(snapshot(0));
    const steps: [number, OrderItemView[]][] = [[1, [item("i1", "New"), item("i2", "New")]]];
    model = applyEvent(
      model,
      envelope("kitchen", 1, "order.placed", { sessionId: "s1", orderId: "o1", items: steps[0]?.[1] }),
    ).model;
    model = applyEvent(
      model,
      envelope("kitchen", 2, "item.changed", { item: item("i1", "Cooking", 2) }),
    ).model;
    expect(kitchenState(model).tickets[0]?.column).toBe("New"); // i2 is still New
    model = applyEvent(
      model,
      envelope("kitchen", 3, "item.changed", { item: item("i2", "Cooking", 2) }),
    ).model;
    expect(kitchenState(model).tickets[0]?.column).toBe("Cooking");
    model = applyEvent(
      model,
      envelope("kitchen", 4, "item.changed", { item: item("i2", "Cancelled", 3) }),
    ).model;
    expect(kitchenState(model).tickets[0]?.items.map((i) => i.orderItemId)).toEqual(["i1"]);
    // An older version of an item never overwrites a newer one.
    model = applyEvent(model, envelope("kitchen", 5, "item.changed", { item: item("i1", "New", 1) })).model;
    expect(kitchenState(model).tickets[0]?.items[0]?.status).toBe("Cooking");
    model = applyEvent(
      model,
      envelope("kitchen", 6, "item.changed", { item: item("i1", "Cancelled", 9) }),
    ).model;
    expect(kitchenState(model).tickets).toHaveLength(0);
    // Session channel: cart and totals follow the events; session.closed marks the session closed.
    let s = applySnapshot(snapshot(0));
    s = applyEvent(
      s,
      envelope(SESSION, 1, "order.placed", {
        sessionId: "s1",
        orderId: "o1",
        items: [item("i1", "New"), item("i2", "New")],
      }),
    ).model;
    expect(sessionState(s).subtotal).toBe(200000);
    s = applyEvent(s, envelope(SESSION, 2, "item.changed", { item: item("i2", "Cancelled", 2) })).model;
    expect(sessionState(s).subtotal).toBe(100000);
    s = applyEvent(s, envelope(SESSION, 3, "session.closed", { sessionId: "s1", reason: "checkout" })).model;
    expect(sessionState(s).session.status).toBe("closed");
  });

  test("NFR3.2 a different epoch or a gap in seq asks for a full reload; the client then loads a fresh snapshot", async () => {
    const model = applySnapshot(snapshot(2));
    expect(
      applyEvent(model, envelope(SESSION, 3, "cart.changed", { sessionId: "s1", cart: cart(3) }, "epoch-2"))
        .outcome,
    ).toBe("reload");
    expect(
      applyEvent(model, envelope(SESSION, 5, "cart.changed", { sessionId: "s1", cart: cart(5) })).outcome,
    ).toBe("reload");

    const h = harness([
      { status: 200, snapshot: snapshot(2) },
      { status: 200, snapshot: snapshot(0, {}, "epoch-2") },
    ]);
    h.client.start();
    h.sources[0]?.open();
    await tick();
    expect(h.client.getModel().epoch).toBe(EPOCH);
    expect(h.client.getStatus()).toBe("live");
    h.sources[0]?.emit(envelope(SESSION, 3, "cart.changed", { sessionId: "s1", cart: cart(3) }, "epoch-2"));
    await tick();
    expect(h.client.getModel().epoch).toBe("epoch-2"); // reloaded without reconnecting the stream
    expect(h.sources).toHaveLength(1);
  });

  test("BR7.4 the client stops reconnecting on 409, 401 or 403 and reports why", async () => {
    expect([401, 403, 409, 500, 0].map(shouldStopReconnecting)).toEqual([true, true, true, false, false]);
    for (const [status, reason] of [
      [409, "session-closed"],
      [401, "unauthenticated"],
      [403, "forbidden"],
    ] as const) {
      const h = harness([{ status: 200, snapshot: snapshot(0) }, { status }]);
      h.client.start();
      h.sources[0]?.open();
      await tick();
      h.sources[0]?.onerror?.(); // stream dropped; the probe tells us why
      await tick();
      expect(h.client.getStatus()).toBe("stopped");
      expect(h.statuses.at(-1)).toEqual({ status: "stopped", reason });
      expect(h.retryTimers()).toHaveLength(0); // no reconnect scheduled
      expect(h.sources).toHaveLength(1);
    }
  });

  test("BR7.4 the retry schedule is 1, 2, 4, 8, then 10 seconds", async () => {
    expect([...BACKOFF_MS]).toEqual([1000, 2000, 4000, 8000, 10000]);
    expect([0, 1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([1000, 2000, 4000, 8000, 10000, 10000, 10000]);
    const h = harness([{ status: 0 }]); // the server is unreachable every time
    h.client.start();
    const waits: number[] = [];
    for (let i = 0; i < 6; i++) {
      h.sources.at(-1)?.onerror?.();
      await tick();
      const timer = h.retryTimers().at(-1);
      if (!timer) throw new Error("no retry timer");
      waits.push(timer.ms);
      timer.fn();
    }
    expect(waits).toEqual([1000, 2000, 4000, 8000, 10000, 10000]);
    expect(h.statuses.some((s) => s.status === "reconnecting")).toBe(true);
  });

  test("BR7.4 an online or visibility event reconnects at once, without waiting for the backoff, and the banner state clears", async () => {
    const h = harness([
      { status: 200, snapshot: snapshot(0) },
      { status: 0 },
      { status: 200, snapshot: snapshot(1) },
    ]);
    h.client.start();
    h.sources[0]?.open();
    await tick();
    expect(h.client.getStatus()).toBe("live");
    h.sources[0]?.onerror?.();
    await tick();
    expect(h.client.getStatus()).toBe("reconnecting"); // "Reconnecting..." banner
    expect(h.sources[0]?.closed).toBe(true); // the browser's own retry is off
    expect(h.retryTimers()).toHaveLength(1);
    h.client.notifyOnline();
    expect(h.sources).toHaveLength(2); // reconnected immediately
    expect(h.retryTimers().filter((t) => t.ms === 1000)).toHaveLength(0); // backoff timer cancelled
    h.sources[1]?.open();
    await tick();
    expect(h.client.getStatus()).toBe("live");
    expect(h.client.getModel().channels[SESSION]?.seq).toBe(1);
    // A hidden tab does nothing; coming back while live does nothing either.
    h.client.notifyVisible(false);
    h.client.notifyVisible(true);
    expect(h.sources).toHaveLength(2);
    // The 30 s heartbeat timer fires: treated as a lost connection.
    const heartbeat = h.timers.filter((t) => t.ms === 30_000 && !t.cleared).at(-1);
    heartbeat?.fn();
    await tick();
    expect(h.client.getStatus()).toBe("reconnecting");
  });
});
