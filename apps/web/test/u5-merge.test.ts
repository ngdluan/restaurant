import { describe, expect, test } from "bun:test";
import type { Envelope, KitchenChannelState, KitchenTicket, OrderItemView } from "@app/contracts";
import { ApiError } from "../src/lib/api.ts";
import {
  actionError,
  advanceAriaLabel,
  boardItems,
  cancelActionFor,
  canDecideCancel,
  canOperateBoard,
  columnOfDropId,
  type DragPayload,
  dropAccepted,
  dropItems,
  itemActionReducer,
  itemMenuFor,
  newItems,
  revertAriaLabel,
  vnDayStartMs,
} from "../src/lib/kitchen.ts";
import { applyEvent, applySnapshot, regroup } from "../src/realtime/merge.ts";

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
const ticket = (items: OrderItemView[], column: KitchenTicket["column"] = "Cooking"): KitchenTicket => ({
  orderId: "o1",
  sessionId: "s1",
  ticketLabel: "1-A",
  placedByLabel: "by guest",
  orderedAt: "2026-12-09T03:00:00.000Z",
  column,
  items,
});
const kitchenModel = (tickets: KitchenTicket[]) =>
  applySnapshot({ epoch: "e1", channels: { kitchen: { seq: 1, state: { tickets } } } });
const event = (type: string, seq: number, data: unknown): Envelope =>
  ({ epoch: "e1", channel: "kitchen", seq, type, data }) as unknown as Envelope;
const stateOf = (m: ReturnType<typeof kitchenModel>) => m.channels.kitchen?.state as KitchenChannelState;

describe("U5 board merge (reuses mergeItem and regroup)", () => {
  test("BR24.2 an approved item arrives as Cancelled: it leaves its ticket and an all-cancelled ticket disappears", () => {
    const base = kitchenModel([ticket([item({ cancelRequested: true, cancelRevision: 1 })])]);
    const cancelled = item({ status: "Cancelled", version: 3, cancelRevision: 2 });
    const { model } = applyEvent(base, event("item.changed", 2, { item: cancelled }));
    expect(stateOf(model).tickets).toHaveLength(0);
    // The cancel.decided that follows carries the same item and changes nothing more (no duplicate).
    const after = applyEvent(model, event("cancel.decided", 3, { item: cancelled, decision: "approved" }));
    expect(stateOf(after.model).tickets).toHaveLength(0);
  });

  test("BR24.3 a rejection keeps the item and clears the request flag even though the version is equal (cancelRevision wins)", () => {
    const base = kitchenModel([ticket([item({ cancelRequested: true, cancelRevision: 1 })])]);
    const rejected = item({ cancelRequested: false, lastCancelDecision: "rejected", cancelRevision: 2 });
    const { model } = applyEvent(base, event("cancel.decided", 2, { item: rejected, decision: "rejected" }));
    expect(stateOf(model).tickets[0]?.items[0]).toMatchObject({
      cancelRequested: false,
      lastCancelDecision: "rejected",
    });
  });

  test("BR23.1 a ticket moves back a column when its lowest item goes back; Remake shows remakeCount", () => {
    const served = item({ status: "Served", version: 4 });
    const base = kitchenModel([ticket([served], "Served")]);
    const back = item({ status: "Ready", version: 5 });
    const one = applyEvent(base, event("item.changed", 2, { item: back })).model;
    expect(stateOf(one).tickets[0]?.column).toBe("Ready");
    const remade = item({ status: "Cooking", version: 6, remakeCount: 1 });
    const two = applyEvent(one, event("item.changed", 3, { item: remade })).model;
    expect(stateOf(two).tickets[0]).toMatchObject({ column: "Cooking" });
    expect(stateOf(two).tickets[0]?.items[0]?.remakeCount).toBe(1);
  });

  test("BR26.4 details.item of a 409 goes through regroup: a stale copy is ignored, a newer one replaces", () => {
    const tickets = [ticket([item({ version: 4, status: "Ready" })], "Ready")];
    expect(regroup(tickets, [item({ version: 3, status: "Cooking" })])[0]?.items[0]?.status).toBe("Ready");
    expect(regroup(tickets, [item({ version: 5, status: "Served" })])[0]?.column).toBe("Served");
  });

  test("BR23.7 a Take away item back at New appears as a new ticket in the New column", () => {
    const back = item({ orderId: "o9", status: "New", takeAway: true, version: 7 });
    const model = kitchenModel([]);
    const next = applyEvent(model, event("item.changed", 2, { item: back })).model;
    expect(stateOf(next).tickets[0]).toMatchObject({ orderId: "o9", column: "New" });
  });
});

describe("U5 kitchen logic", () => {
  test("FR3.1 FR3.2 a drop is accepted only on the next column and moves the one dragged item", () => {
    const items = [item({ orderItemId: "a" }), item({ orderItemId: "b" })];
    const itemDrag: DragPayload = { kind: "item", orderItemId: "a", fromColumn: "Cooking" };
    expect(dropAccepted(itemDrag, "Ready")).toBe(true);
    for (const wrong of ["New", "Cooking", "Served", null] as const)
      expect(dropAccepted(itemDrag, wrong)).toBe(false);
    expect(dropItems(itemDrag, items).map((i) => i.orderItemId)).toEqual(["a"]);
    // The item already moved on: nothing to drop.
    expect(dropItems({ ...itemDrag, fromColumn: "New" }, items)).toEqual([]);
    expect(columnOfDropId("col:Ready")).toBe("Ready");
    expect(columnOfDropId("col:Nope")).toBeNull();
  });

  test("FR4.2 FR4.6 the board is operable only when the server said so (null while loading is read-only)", () => {
    expect(canOperateBoard(true)).toBe(true);
    expect(canOperateBoard(false)).toBe(false);
    expect(canOperateBoard(null)).toBe(false);
    expect(canDecideCancel(true)).toBe(true);
    expect(canDecideCancel(null)).toBe(false);
  });

  test("BR23.1 BR23.3 the item menu follows the status alone: back steps from Cooking, Ready, Served; Remake from Ready, Served", () => {
    expect(itemMenuFor("New")).toEqual([]);
    expect(itemMenuFor("Cooking").map((e) => e.label)).toEqual(["New <-"]);
    expect(itemMenuFor("Ready").map((e) => e.label)).toEqual(["Cooking <-", "Remake"]);
    expect(itemMenuFor("Served").map((e) => e.label)).toEqual(["Ready <-", "Remake"]);
    expect(itemMenuFor("Cancelled")).toEqual([]);
  });

  test("FR2.3 the card's icon-button names state the action and the target column", () => {
    expect(advanceAriaLabel("New")).toBe("Move to Cooking");
    expect(advanceAriaLabel("Ready")).toBe("Move to Served");
    expect(advanceAriaLabel("Served")).toBeNull();
    expect(revertAriaLabel("New")).toBeNull();
    expect(revertAriaLabel("Cooking")).toBe("Back to New");
    expect(revertAriaLabel("Served")).toBe("Back to Ready");
  });

  test("BR25.1 the cancel action follows the item status and whether a request is pending", () => {
    expect(cancelActionFor(item({ status: "New" }))).toBe("cancel");
    expect(cancelActionFor(item({ status: "Cooking" }))).toBe("request");
    expect(cancelActionFor(item({ status: "Ready", cancelRequested: true }))).toBe("withdraw");
    expect(cancelActionFor(item({ status: "Served" }))).toBeNull();
    expect(cancelActionFor(item({ status: "Cancelled" }))).toBeNull();
  });

  test("BR26.4 in-place error texts: conflict keeps the server message and item, closed request names the decision", () => {
    const current = item({ status: "Ready" });
    const conflict = actionError(
      new ApiError(409, "STATUS_CONFLICT", "This item is already Ready", { item: current }),
    );
    expect(conflict).toEqual({ text: "This item is already Ready", item: current });
    expect(
      actionError(new ApiError(409, "CANCEL_REQUEST_CLOSED", "x", { decision: "approved", item: current }))
        .text,
    ).toBe("Request already approved");
    expect(actionError(new ApiError(403, "FORBIDDEN", "x")).text).toBe("You don't have access");
    expect(actionError(new ApiError(409, "SESSION_CLOSED", "x")).text).toBe("This session is closed");
  });

  test("BR26.4 the action state keeps a message per item and clears only that one", () => {
    let s = itemActionReducer({ busyItemId: null, messages: {} }, { type: "busy", id: "a" });
    s = itemActionReducer(s, { type: "message", id: "a", message: { tone: "error", text: "x" } });
    s = itemActionReducer(s, { type: "message", id: "b", message: { tone: "info", text: "y" } });
    s = itemActionReducer(s, { type: "clear", id: "a" });
    expect(Object.keys(s.messages)).toEqual(["b"]);
    expect(s.busyItemId).toBe("a");
  });

  test("BR26.3 the Served column keeps only items served today by Vietnam time (cut at 17:00 UTC)", () => {
    // 2026-12-09 16:59 UTC = 23:59 VN; one minute later it is the next Vietnam day.
    const before = Date.parse("2026-12-09T16:59:00.000Z");
    const after = Date.parse("2026-12-09T17:01:00.000Z");
    expect(vnDayStartMs(before)).toBe(Date.parse("2026-12-08T17:00:00.000Z"));
    expect(vnDayStartMs(after)).toBe(Date.parse("2026-12-09T17:00:00.000Z"));
    const served = ticket(
      [item({ status: "Served", statusChangedAt: "2026-12-09T10:00:00.000Z" })],
      "Served",
    );
    expect(boardItems([served], before).Served).toHaveLength(1);
    expect(boardItems([served], after).Served).toEqual([]);
  });

  test("AC4.1.1 new items are found by id once the first render has set the baseline", () => {
    const a = item();
    const b = item({ orderItemId: "i2" });
    expect(newItems([a], null).fresh).toEqual([]);
    expect(newItems([a, b], new Set(["i1"])).fresh.map((i) => i.orderItemId)).toEqual(["i2"]);
  });
});
