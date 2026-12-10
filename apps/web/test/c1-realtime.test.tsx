import { describe, expect, test } from "bun:test";
import type { Dish, Envelope, Menu, SessionChannelState, Snapshot } from "@app/contracts";
import { applyAvailability, shouldReloadForSnapshot, shouldReloadMenu } from "../src/lib/menu-view.ts";
import { type EventSourceLike, RealtimeClient } from "../src/realtime/client.ts";
import { applyEvent, applySnapshot, type RealtimeModel } from "../src/realtime/merge.ts";

const EPOCH = "epoch-1";
const SESSION = "session:s1";

const dish = (id: string, over: Partial<Dish> = {}): Dish => ({
  dishId: id,
  categoryId: "c1",
  name: `Dish ${id}`,
  description: "",
  sellingPrice: 1000,
  originalPrice: null,
  discountPct: 0,
  kcal: null,
  bestPick: false,
  soldOut: false,
  imageUrl: null,
  imageSrcSet: null,
  ingredients: [],
  ...over,
});
const menu = (): Menu => ({
  categories: [{ categoryId: "c1", name: "Noodles", sortOrder: 1 }],
  dishes: [dish("a"), dish("b"), dish("c", { soldOut: true })],
});

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
class FakeSource implements EventSourceLike {
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, ((e: { data: string }) => void)[]>();
  addEventListener(type: string, listener: (e: { data: string }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {}
  open() {
    this.onopen?.();
  }
  emit(env: Envelope) {
    for (const l of this.listeners.get(env.type) ?? []) l({ data: JSON.stringify(env) });
  }
}

const state: SessionChannelState = {
  session: {
    sessionId: "s1",
    tableId: "t1",
    label: "1-A",
    status: "open",
    openedAt: "2026-12-08T02:00:00.000Z",
  },
  cart: { sessionId: "s1", version: 0, lines: [] },
  items: [],
  subtotal: 0,
};
const snapshot = (seq: number, epoch = EPOCH): Snapshot => ({
  epoch,
  channels: { [SESSION]: { seq, state } },
});
const available = (seq: number, dishId: string, soldOut: boolean, hidden: boolean, epoch = EPOCH): Envelope =>
  ({
    epoch,
    seq,
    channel: SESSION,
    type: "dish.availability_changed",
    at: "2026-12-08T02:00:00.000Z",
    data: { dishId, soldOut, hidden },
  }) as Envelope;

describe("U3 C1 realtime availability (AC1.4.4, NFR3.3)", () => {
  test("AC1.4.4 dish.availability_changed on the session channel is applied and recorded per dish", () => {
    const model = applySnapshot(snapshot(0));
    const { model: next, outcome } = applyEvent(model, available(1, "a", true, false));
    expect(outcome).toBe("applied");
    expect(next.availability).toEqual({ a: { soldOut: true, hidden: false } });
    expect(next.channels[SESSION]?.seq).toBe(1);
    const later = applyEvent(next, available(2, "a", false, true)).model;
    expect(later.availability).toEqual({ a: { soldOut: false, hidden: true } }); // the latest wins
    expect(applyEvent(later, available(3, "b", true, false)).model.availability).toEqual({
      a: { soldOut: false, hidden: true },
      b: { soldOut: true, hidden: false },
    });
  });

  test("BR7.3 a duplicate is ignored, and a gap in seq asks for a reload instead of guessing", () => {
    const model = applyEvent(applySnapshot(snapshot(0)), available(1, "a", true, false)).model;
    expect(applyEvent(model, available(1, "a", false, false)).outcome).toBe("ignored");
    expect(applyEvent(model, available(3, "a", false, false)).outcome).toBe("reload");
    expect(applyEvent(model, available(2, "a", false, false, "other-epoch")).outcome).toBe("reload");
  });

  test("AC1.4.4 a sold-out dish stays on the menu and is marked; a hidden one leaves it", () => {
    const shown = applyAvailability(menu(), {
      a: { soldOut: true, hidden: false },
      b: { soldOut: false, hidden: true },
    });
    expect(shown.dishes.map((d) => d.dishId)).toEqual(["a", "c"]);
    expect(shown.dishes.find((d) => d.dishId === "a")?.soldOut).toBe(true);
  });

  test("a dish back in stock loses the mark, an unknown dish is ignored, and no flags leave the menu as loaded", () => {
    const back = applyAvailability(menu(), {
      c: { soldOut: false, hidden: false },
      zzz: { soldOut: true, hidden: true },
    });
    expect(back.dishes.find((d) => d.dishId === "c")?.soldOut).toBe(false);
    expect(back.dishes).toHaveLength(3);
    expect(applyAvailability(menu(), {})).toEqual(menu());
  });

  test("the menu that was loaded is not changed in place", () => {
    const original = menu();
    applyAvailability(original, { a: { soldOut: true, hidden: true } });
    expect(original).toEqual(menu());
  });

  test("a new snapshot drops the recorded flags", () => {
    const model: RealtimeModel = applyEvent(applySnapshot(snapshot(0)), available(1, "a", true, false)).model;
    expect(applySnapshot(snapshot(5)).availability).toBeUndefined();
    expect(model.availability?.a?.soldOut).toBe(true);
  });

  test("AC1.4.4 flags seen before a lost stream do not beat the menu read again: sold out and hidden are lifted meanwhile", async () => {
    const sources: FakeSource[] = [];
    let calls = 0;
    const client = new RealtimeClient({
      channels: [SESSION],
      createEventSource: () => {
        const source = new FakeSource();
        sources.push(source);
        return source;
      },
      fetchSnapshot: async () => {
        calls++;
        return { status: 200, snapshot: snapshot(calls === 1 ? 0 : 7) };
      },
      setTimer: () => 0,
      clearTimer: () => {},
      onModel: () => {},
      onStatus: () => {},
    });
    client.start();
    sources[0]?.open();
    await tick();
    sources[0]?.emit(available(1, "a", true, false));
    sources[0]?.emit(available(2, "b", false, true));
    expect(client.getModel().availability).toEqual({
      a: { soldOut: true, hidden: false },
      b: { soldOut: false, hidden: true },
    });
    const before = client.getModel().loads;
    // The stream loses events 3..6 (a Manager lifted both flags); the next one shows a gap and the snapshot is read again.
    sources[0]?.emit(available(7, "c", true, false));
    await tick();
    expect(client.getModel().loads).toBe((before ?? 0) + 1);
    expect(client.getModel().availability).toBeUndefined(); // the old flags are gone
    // The menu read after that snapshot says both dishes are normal: the cards show normally.
    const reloaded = menu();
    const shown = applyAvailability(reloaded, client.getModel().availability ?? {});
    expect(shown.dishes.find((d) => d.dishId === "a")?.soldOut).toBe(false);
    expect(shown.dishes.some((d) => d.dishId === "b")).toBe(true);
    // Only an event after that reload lays over it.
    sources[0]?.emit(available(8, "a", true, false));
    expect(applyAvailability(reloaded, client.getModel().availability ?? {}).dishes[0]?.soldOut).toBe(true);
    client.stop();
  });

  test("the menu is read again for a snapshot after the first, not for the first", () => {
    expect(shouldReloadForSnapshot(0, 1)).toBe(false);
    expect(shouldReloadForSnapshot(1, 1)).toBe(false);
    expect(shouldReloadForSnapshot(1, 2)).toBe(true);
  });

  test("AC1.4.4 the menu is read again when the stream is live again after being lost, not on the first connect", () => {
    expect(shouldReloadMenu(null, "connecting", false)).toBe(false);
    expect(shouldReloadMenu("connecting", "live", false)).toBe(false); // first connection
    expect(shouldReloadMenu("live", "reconnecting", true)).toBe(false);
    expect(shouldReloadMenu("reconnecting", "live", true)).toBe(true);
    expect(shouldReloadMenu("connecting", "live", true)).toBe(true);
    expect(shouldReloadMenu("live", "live", true)).toBe(false);
  });
});
