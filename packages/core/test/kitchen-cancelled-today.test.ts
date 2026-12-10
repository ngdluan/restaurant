import { beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { advance, type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const place = () => placeOrder(fx, s, [{ dish: 0 }]).items[0] as OrderItemView;
const state = () => fx.core.views.kitchenState(fx.database.db);
const cancelNew = (item: OrderItemView) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.cancelItem(tx, s.guest, item.orderItemId, {
      expectedStatus: "New",
      version: item.version,
    }),
  );
const requestAndApprove = (item: OrderItemView) =>
  fx.database.writeTx((tx) => {
    const made = fx.core.kitchen.requestCancel(tx, s.guest, item.orderItemId, {
      expectedStatus: item.status,
      version: item.version,
    });
    return fx.core.kitchen.decideCancel(tx, fx.actors.kitchen, made.cancelRequestId, {
      decision: "approved",
      version: item.version,
    });
  });

describe("FR6.1 cancelledToday on the kitchen state", () => {
  test("a cancelled item is listed in cancelledToday and is in no ticket (NFR: not in New, Cooking, Ready)", () => {
    const item = place();
    cancelNew(item);
    const { tickets, cancelledToday } = state();
    expect(tickets).toHaveLength(0); // an all-cancelled ticket still leaves the board
    expect(cancelledToday?.map((i) => [i.orderItemId, i.status])).toEqual([[item.orderItemId, "Cancelled"]]);
  });

  test("an approved cancel of a Cooking item lands there, newest first, while the other item stays in its ticket", () => {
    const [first, second, third] = [place(), place(), place()] as [
      OrderItemView,
      OrderItemView,
      OrderItemView,
    ];
    cancelNew(first);
    fx.clock.advance(60_000);
    const cooking = advance(fx, fx.actors.kitchen, second);
    requestAndApprove(cooking);
    const { tickets, cancelledToday } = state();
    expect(cancelledToday?.map((i) => i.orderItemId)).toEqual([second.orderItemId, first.orderItemId]);
    const live = tickets.flatMap((t) => t.items.map((i) => i.orderItemId));
    expect(live).toEqual([third.orderItemId]);
  });

  test("items cancelled before today (Vietnam time) are not included", () => {
    cancelNew(place());
    fx.clock.advance(24 * 60 * 60 * 1000); // fixture time 09:00 VN: one day later is the next Vietnam day
    expect(state().cancelledToday).toEqual([]);
  });

  test("a served or cooking item is never listed", () => {
    advance(fx, fx.actors.kitchen, place());
    expect(state().cancelledToday).toEqual([]);
  });
});
