import { beforeEach, describe, expect, test } from "bun:test";
import type { Actor, DomainEvent, OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import {
  advance,
  captureEvents,
  expectDomainError,
  type OpenedSession,
  openWithGuest,
  placeOrder,
} from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

function itemAt(status: "Cooking" | "Ready"): OrderItemView {
  const placed = placeOrder(fx, s, [{ dish: 0 }]).items[0] as OrderItemView;
  let item = advance(fx, fx.actors.kitchen, placed);
  if (status === "Ready") item = advance(fx, fx.actors.kitchen, item);
  return item;
}
const request = (item: OrderItemView, actor: Actor = s.guest) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.requestCancel(tx, actor, item.orderItemId, {
      expectedStatus: item.status,
      version: item.version,
    }),
  );
const decide = (actor: Actor, id: string, decision: "approved" | "rejected", version = 1) =>
  fx.database.writeTx((tx) => fx.core.kitchen.decideCancel(tx, actor, id, { decision, version }));
const rows = () => fx.database.db.select().from(schema.cancelRequest).all();
const view = (item: OrderItemView) =>
  fx.core.kitchen.toView(
    fx.database.db,
    fx.core.kitchen.getItems(fx.database.db, [item.orderItemId]),
  )[0] as OrderItemView;

describe("U5 decideCancel", () => {
  test("BR24.2 Approve turns a Cooking item into Cancelled, closes the request and ignores money", () => {
    const item = itemAt("Cooking");
    const made = request(item);
    const events = captureEvents(fx);
    const done = decide(fx.actors.kitchen, made.cancelRequestId, "approved");
    expect(done.decision).toBe("approved");
    expect(done.item).toMatchObject({
      status: "Cancelled",
      version: item.version + 1,
      cancelRequested: false,
    });
    const row = rows()[0];
    expect(row).toMatchObject({ decision: "approved", decidedBy: fx.actors.kitchen.id });
    // The cancelled item leaves the board (BR6.3, AC4.1.4).
    expect(fx.core.views.kitchenState(fx.database.db).tickets).toHaveLength(0);
    // item.changed first, then cancel.decided (functional-spec ii.2), both after commit.
    expect(events.map((e: DomainEvent) => e.type)).toEqual(["item.changed", "cancel.decided"]);
  });

  test("BR24.2 Approve ignores a stale version when the kitchen moved the item Cooking -> Ready meanwhile", () => {
    const item = itemAt("Cooking");
    const made = request(item);
    advance(fx, fx.actors.kitchen, item); // Cooking -> Ready; the request stays valid
    const done = decide(fx.actors.kitchen, made.cancelRequestId, "approved", item.version);
    expect(done.decision).toBe("approved");
    expect(done.item.status).toBe("Cancelled");
  });

  test("BR24.3 Reject keeps the item untouched, turns the flag off and sets lastCancelDecision", () => {
    const item = itemAt("Ready");
    const made = request(item);
    const events = captureEvents(fx);
    const done = decide(fx.actors.kitchen, made.cancelRequestId, "rejected");
    expect(done.decision).toBe("rejected");
    expect(done.item).toMatchObject({
      status: "Ready",
      version: item.version,
      cancelRequested: false,
      lastCancelDecision: "rejected",
    });
    expect(events.map((e: DomainEvent) => e.type)).toEqual(["cancel.decided"]);
    // The sender may ask again after a rejection.
    expect(request(view(item)).cancelRequestId).toBeTruthy();
  });

  test("BR24.1 FR4.6 only a staff role whose board switch is on decides: a guest and a switched-off role are FORBIDDEN even with the right id", () => {
    const made = request(itemAt("Cooking"));
    fx.database.writeTx((tx) =>
      fx.core.kitchen.setBoardAccess(tx, fx.actors.owner, {
        Waiter: false,
        Kitchen: true,
        Manager: false,
        SuperAdmin: true,
      }),
    );
    for (const actor of [fx.actors.waiter, fx.actors.manager, s.guest])
      expectDomainError(() => decide(actor, made.cancelRequestId, "approved"), "FORBIDDEN");
    expect(rows()[0]?.decision).toBeNull();
    // The wrong role never learns whether the id exists (NFR6.30).
    expectDomainError(() => decide(fx.actors.waiter, "no-such-request", "approved"), "FORBIDDEN");
    expectDomainError(() => decide(fx.actors.kitchen, "no-such-request", "approved"), "NOT_FOUND");
  });

  test("BR24.5 a request the guest withdrew first gives CANCEL_REQUEST_CLOSED and the item is never cancelled", () => {
    const item = itemAt("Cooking");
    const made = request(item);
    fx.database.writeTx((tx) => fx.core.kitchen.withdrawCancel(tx, s.guest, made.cancelRequestId));
    const error = expectDomainError(
      () => decide(fx.actors.kitchen, made.cancelRequestId, "approved"),
      "CANCEL_REQUEST_CLOSED",
    );
    expect(error.details).toMatchObject({ decision: "withdrawn" });
    expect(view(item).status).toBe("Cooking");
  });

  test("BR24.5 two kitchens deciding the same request: the first wins, the second gets the closed decision", () => {
    const made = request(itemAt("Cooking"));
    decide(fx.actors.kitchen, made.cancelRequestId, "approved");
    const error = expectDomainError(
      () => decide(fx.actors.kitchen, made.cancelRequestId, "rejected"),
      "CANCEL_REQUEST_CLOSED",
    );
    expect(error.details).toMatchObject({ decision: "approved" });
    expect((error.details as { item: OrderItemView }).item.status).toBe("Cancelled");
  });

  test("BR24.4 a pending request on an item that is no longer Cooking or Ready expires and changes nothing", () => {
    const item = itemAt("Cooking");
    const made = request(item);
    // Defensive path: force the item to Served without the normal hook (a bug elsewhere must not cancel it).
    fx.database.db
      .update(schema.itemProgress)
      .set({ status: "Served" })
      .where(eq(schema.itemProgress.orderItemId, item.orderItemId))
      .run();
    const done = decide(fx.actors.kitchen, made.cancelRequestId, "approved");
    expect(done.decision).toBe("expired");
    expect(done.item.status).toBe("Served");
    expect(rows()[0]).toMatchObject({ decision: "expired", decidedBy: null });
  });

  test("BR24.6 after checkout the request is already closed, so a decision is CANCEL_REQUEST_CLOSED", () => {
    const item = itemAt("Ready");
    const made = request(item);
    advance(fx, fx.actors.waiter, item); // Served expires the request (BR21.9)
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(
      () => decide(fx.actors.kitchen, made.cancelRequestId, "approved"),
      "CANCEL_REQUEST_CLOSED",
    );
  });
});
