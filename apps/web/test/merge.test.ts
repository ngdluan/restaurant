import { describe, expect, test } from "bun:test";
import type { Envelope, ItemStatus, OrderItemView, SessionChannelState, Snapshot } from "@app/contracts";
import { applyEvent, applySnapshot, isNewerItem, mergeItem, newerItem } from "../src/realtime/merge.ts";

const item = (over: Partial<OrderItemView> = {}): OrderItemView => ({
  orderItemId: "i1",
  orderId: "o1",
  sessionId: "s1",
  dishName: "Pho",
  unitPrice: 1000,
  imageUrl: null,
  quantity: 1,
  note: "",
  status: "Cooking" as ItemStatus,
  version: 2,
  cancelRequested: false,
  takeAway: false,
  remakeCount: 0,
  placedByLabel: "by guest",
  ticketLabel: "1-A",
  orderedAt: "2026-12-09T02:00:00.000Z",
  statusChangedAt: "2026-12-09T02:00:00.000Z",
  ...over,
});

describe("U4 mergeItem (BR22.7)", () => {
  test("NFR3.4 a higher version wins whatever the cancelRevision", () => {
    expect(
      isNewerItem(item({ version: 3, cancelRevision: 0 }), item({ version: 2, cancelRevision: 5 })),
    ).toBe(true);
    expect(
      isNewerItem(item({ version: 1, cancelRevision: 9 }), item({ version: 2, cancelRevision: 0 })),
    ).toBe(false);
  });

  test("BR22.7 at the same version a higher cancelRevision wins; a missing one counts as 0", () => {
    const flagged = item({ cancelRequested: true, cancelRevision: 1 });
    expect(isNewerItem(flagged, item())).toBe(true);
    expect(newerItem(item(), flagged)).toBe(flagged);
    // The older copy (no request) never overwrites the newer one (with the request).
    expect(mergeItem([flagged], item())).toEqual([flagged]);
  });

  test("BR22.7 equal pairs are ignored, so a replayed event changes nothing and the array is untouched", () => {
    const list = [item({ cancelRevision: 2 })];
    expect(mergeItem(list, item({ cancelRevision: 2, cancelRequested: true }))).toBe(list);
  });

  test("BR22.7 an unknown item is appended; a withdrawn request (revision +1) replaces the pending one", () => {
    const pending = item({ cancelRequested: true, cancelRevision: 1 });
    const withdrawn = item({ cancelRequested: false, cancelRevision: 2, lastCancelDecision: "withdrawn" });
    expect(mergeItem([pending], withdrawn)[0]).toBe(withdrawn);
    expect(mergeItem([pending], item({ orderItemId: "i2" }))).toHaveLength(2);
  });
});

function sessionSnapshot(items: OrderItemView[], seq = 3): Snapshot {
  const state: SessionChannelState = {
    session: { sessionId: "s1", tableId: "t1", label: "1-A", status: "open", openedAt: "x" },
    cart: { sessionId: "s1", version: 0, lines: [] },
    items,
    subtotal: 0,
  };
  return { epoch: "e1", channels: { "session:s1": { seq, state } } };
}
const event = (seq: number, type: Envelope["type"], data: unknown): Envelope =>
  ({ epoch: "e1", seq, channel: "session:s1", type, at: "x", data }) as Envelope;
const itemsOf = (m: ReturnType<typeof applySnapshot>) =>
  ((m.channels["session:s1"]?.state ?? { items: [] }) as SessionChannelState).items;

describe("U4 reducer: cancel events through the one merge rule", () => {
  test("BR22.7 cancel.requested then cancel.decided update the item without a version change", () => {
    let model = applySnapshot(sessionSnapshot([item()]));
    const requested = item({
      cancelRequested: true,
      cancelRevision: 1,
      cancelRequest: { cancelRequestId: "c1", requestedByLabel: "Guest 1", requestedAt: "x" },
    });
    model = applyEvent(model, event(4, "cancel.requested", { cancelRequestId: "c1", item: requested })).model;
    expect(itemsOf(model)[0]?.cancelRequested).toBe(true);
    const decided = item({ cancelRequested: false, cancelRevision: 2, lastCancelDecision: "rejected" });
    model = applyEvent(
      model,
      event(5, "cancel.decided", { cancelRequestId: "c1", decision: "rejected", item: decided }),
    ).model;
    expect(itemsOf(model)[0]).toMatchObject({ cancelRequested: false, lastCancelDecision: "rejected" });
  });

  test("NFR3.4 reconnect: the buffered events replayed over a newer snapshot do not duplicate or regress items", () => {
    const newest = item({ cancelRequested: true, cancelRevision: 1, version: 3 });
    const buffered = [
      event(2, "order.placed", {
        sessionId: "s1",
        orderId: "o1",
        items: [item({ version: 1, status: "New" })],
      }),
      event(3, "item.changed", { item: item({ version: 2 }) }),
      event(4, "cancel.requested", {
        cancelRequestId: "c1",
        item: item({ cancelRequested: true, cancelRevision: 1 }),
      }),
    ];
    const model = applySnapshot(sessionSnapshot([newest], 4), buffered);
    expect(itemsOf(model)).toEqual([newest]); // old events are at or below the snapshot seq: ignored
    const later = applyEvent(model, event(5, "item.changed", { item: item({ version: 2 }) }));
    expect(later.model.channels["session:s1"]?.seq).toBe(5);
    expect(itemsOf(later.model)).toEqual([newest]); // and an older copy never overwrites the newer one
  });

  test("NFR3.4 a gap in seq asks for a reload instead of guessing", () => {
    const model = applySnapshot(sessionSnapshot([item()], 3));
    expect(applyEvent(model, event(6, "cancel.requested", { item: item() })).outcome).toBe("reload");
    expect(applyEvent(model, event(3, "cancel.requested", { item: item() })).outcome).toBe("ignored");
  });
});
