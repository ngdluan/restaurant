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

/** One item pushed to Cooking (or Ready with `ready`). */
function cookingItem(ready = false, session = s): OrderItemView {
  const placed = placeOrder(fx, session, [{ dish: 0 }]).items[0] as OrderItemView;
  let item = advance(fx, fx.actors.kitchen, placed);
  if (ready) item = advance(fx, fx.actors.kitchen, item);
  return item;
}
const request = (actor: Actor, item: OrderItemView, note?: string, status = item.status) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.requestCancel(tx, actor, item.orderItemId, {
      expectedStatus: status,
      version: item.version,
      ...(note === undefined ? {} : { note }),
    }),
  );
const withdraw = (actor: Actor, id: string) =>
  fx.database.writeTx((tx) => fx.core.kitchen.withdrawCancel(tx, actor, id));
const view = (item: OrderItemView) =>
  fx.core.kitchen.toView(
    fx.database.db,
    fx.core.kitchen.getItems(fx.database.db, [item.orderItemId]),
  )[0] as OrderItemView;
const requestRows = () => fx.database.db.select().from(schema.cancelRequest).all();

describe("U4 KitchenWorkflow cancel requests", () => {
  test("BR21.5 a request on a Cooking item sets the flag and shows it, without changing status or version", () => {
    const item = cookingItem();
    const events = captureEvents(fx);
    const made = request(s.guest, item, "  changed my mind  ");
    expect(made.note).toBe("changed my mind");
    const after = view(item);
    expect(after).toMatchObject({
      status: "Cooking",
      version: item.version,
      cancelRequested: true,
      cancelRevision: 1,
      lastCancelDecision: null,
    });
    expect(after.cancelRequest).toMatchObject({
      cancelRequestId: made.cancelRequestId,
      requestedByLabel: "Guest 1",
      note: "changed my mind",
    });
    expect(JSON.stringify(after)).not.toContain(s.guest.id);
    const e = events.find((x: DomainEvent) => x.type === "cancel.requested");
    expect(e?.channels).toEqual(["kitchen", "staff", `session:${s.sessionId}`]);
  });

  test("BR21.2 a Ready item works too; New, Served and Cancelled are a 400 on expectedStatus", () => {
    const ready = cookingItem(true);
    expect(request(s.guest, ready).cancelRequestId).toBeTruthy();
    const fresh = placeOrder(fx, s, [{ dish: 1 }]).items[0] as OrderItemView;
    for (const status of ["New", "Served", "Cancelled"] as const) {
      const error = expectDomainError(() => request(s.guest, fresh, undefined, status), "VALIDATION_FAILED");
      expect(error.details).toHaveProperty("fields.expectedStatus");
    }
  });

  test("BR21.2 the kitchen moved the item meanwhile: STATUS_CONFLICT with the current item and a clear message", () => {
    const item = cookingItem();
    advance(fx, fx.actors.kitchen, item); // Cooking -> Ready just before the guest taps
    const error = expectDomainError(() => request(s.guest, item), "STATUS_CONFLICT");
    expect(error.message).toBe("This item is already Ready");
    expect((error.details as { item: OrderItemView }).item.status).toBe("Ready");
    expect(requestRows()).toHaveLength(0);
  });

  test("BR21.3 a second request on the same item is CANCEL_ALREADY_REQUESTED with the redrawn item", () => {
    const item = cookingItem();
    request(s.guest, item);
    const error = expectDomainError(() => request(fx.actors.waiter, item), "CANCEL_ALREADY_REQUESTED");
    expect((error.details as { item: OrderItemView }).item.cancelRequested).toBe(true);
    expect(requestRows()).toHaveLength(1);
  });

  test("BR21.3 two concurrent requests (the second runs after the first commits) leave exactly one pending", () => {
    const item = cookingItem();
    const outcomes = [s.guest, fx.actors.manager].map((actor) => {
      try {
        return request(actor, item).cancelRequestId;
      } catch (e) {
        return (e as { code: string }).code;
      }
    });
    expect(outcomes.filter((o) => o === "CANCEL_ALREADY_REQUESTED")).toHaveLength(1);
    expect(requestRows().filter((r) => r.decision === null)).toHaveLength(1);
  });

  test("BR21.7 a note over 200 characters is rejected; blank saves as null", () => {
    const item = cookingItem();
    const error = expectDomainError(() => request(s.guest, item, "x".repeat(201)), "VALIDATION_FAILED");
    expect(error.details).toHaveProperty("fields.note");
    const made = request(s.guest, item, "   ");
    expect(made.note).toBeNull();
    expect(view(item).cancelRequest?.note).toBeUndefined();
  });

  test("BR21.1 who may request: guest of the session, Waiter, Manager, SuperAdmin; Kitchen no; guest of another session sees 404", () => {
    const a = cookingItem();
    expectDomainError(() => request(fx.actors.kitchen, a), "FORBIDDEN");
    const other = openWithGuest(fx, 1);
    expectDomainError(() => request(other.guest, a), "NOT_FOUND");
    expect(requestRows()).toHaveLength(0);
    for (const actor of [fx.actors.waiter, fx.actors.manager, fx.actors.owner]) {
      const item = cookingItem();
      expect(request(actor, item).cancelRequestId).toBeTruthy();
    }
    const staffItem = fx.core.kitchen
      .listSessionItems(fx.database.db, s.sessionId)
      .find((r) => r.cancelRequested);
    expect(
      view({ orderItemId: staffItem?.orderItemId } as OrderItemView).cancelRequest?.requestedByLabel,
    ).toMatch(/^(Waiter|Manager)$/);
  });

  test("BR21.6 after checkout nobody can send a request", () => {
    const item = cookingItem();
    // Serve it so checkout is allowed, then close the session.
    let current = advance(fx, fx.actors.kitchen, item);
    current = advance(fx, fx.actors.waiter, current);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(() => request(fx.actors.manager, current, undefined, "Cooking"), "SESSION_CLOSED");
    expect(requestRows()).toHaveLength(0);
  });

  test("BR21.8 the sender withdraws: decision withdrawn, flag off, status and version untouched, lastCancelDecision set", () => {
    const item = cookingItem();
    const made = request(s.guest, item);
    const events = captureEvents(fx);
    const done = withdraw(s.guest, made.cancelRequestId);
    expect(done.decision).toBe("withdrawn");
    expect(done.item).toMatchObject({
      cancelRequested: false,
      status: "Cooking",
      version: item.version,
      lastCancelDecision: "withdrawn",
      cancelRevision: 2,
    });
    expect(events.find((e) => e.type === "cancel.decided")?.data).toMatchObject({ decision: "withdrawn" });
    // A new request becomes possible and clears the notice.
    request(s.guest, item);
    expect(view(item)).toMatchObject({ cancelRequested: true, lastCancelDecision: null, cancelRevision: 3 });
  });

  test("BR21.8 withdrawing twice, or after the request was decided, gives CANCEL_REQUEST_CLOSED with decision and item", () => {
    const item = cookingItem();
    const made = request(s.guest, item);
    withdraw(s.guest, made.cancelRequestId);
    const error = expectDomainError(() => withdraw(s.guest, made.cancelRequestId), "CANCEL_REQUEST_CLOSED");
    expect(error.details).toMatchObject({ decision: "withdrawn" });
    expect((error.details as { item: OrderItemView }).item.cancelRequested).toBe(false);
  });

  test("BR21.8 permissions: another guest and Kitchen cannot withdraw; staff can; a guest of another session sees 404", () => {
    const item = cookingItem();
    const made = request(s.guest, item);
    const code = fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, s.guest, s.sessionId));
    const joined = fx.database.writeTx((tx) => fx.core.tableSessions.join(tx, code.code, undefined, false));
    const second: Actor = { kind: "device", id: joined.guestDeviceId, role: "Guest", sessionId: s.sessionId };
    expectDomainError(() => withdraw(second, made.cancelRequestId), "FORBIDDEN");
    expectDomainError(() => withdraw(fx.actors.kitchen, made.cancelRequestId), "FORBIDDEN");
    expectDomainError(() => withdraw(openWithGuest(fx, 1).guest, made.cancelRequestId), "NOT_FOUND");
    expectDomainError(() => withdraw(s.guest, "no-such-request"), "NOT_FOUND");
    expect(withdraw(fx.actors.waiter, made.cancelRequestId).decision).toBe("withdrawn");
  });

  test("BR21.9 serving an item that has a pending request expires it in the same transaction", () => {
    const item = cookingItem(true);
    const made = request(s.guest, item);
    const ready = view(item);
    const events = captureEvents(fx);
    advance(fx, fx.actors.waiter, ready); // Ready -> Served
    const row = requestRows().find((r) => r.cancelRequestId === made.cancelRequestId);
    expect(row?.decision).toBe("expired");
    expect(row?.decidedBy).toBeNull();
    expect(view(item)).toMatchObject({ status: "Served", cancelRequested: false, lastCancelDecision: null });
    expect(events.map((e) => e.type)).toEqual(["cancel.decided", "item.changed"]);
  });

  test("BR21.9 closeCancelRequest never overwrites a decision that is already there", () => {
    const item = cookingItem();
    const made = request(s.guest, item);
    fx.database.writeTx((tx) =>
      fx.core.kitchen.closeCancelRequest(tx, made.cancelRequestId, "rejected", fx.actors.kitchen),
    );
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.kitchen.closeCancelRequest(tx, made.cancelRequestId, "withdrawn", s.guest),
        ),
      "CANCEL_REQUEST_CLOSED",
    );
    expect(requestRows()[0]?.decision).toBe("rejected");
    expect(view(item).lastCancelDecision).toBe("rejected");
  });

  test("BR21.10 the staff channel and GET /tables count pending requests per session", () => {
    const a = cookingItem();
    const b = cookingItem();
    const made = request(s.guest, a);
    request(s.guest, b);
    const count = () =>
      fx.core.views.staffState(fx.database.db).sessions.find((x) => x.session.sessionId === s.sessionId)
        ?.pendingCancelRequests;
    expect(count()).toBe(2);
    expect(
      fx.core.views
        .tables(fx.database.db)
        .flatMap((t) => t.openSessions)
        .find((x) => x.sessionId === s.sessionId)?.pendingCancelRequests,
    ).toBe(2);
    withdraw(s.guest, made.cancelRequestId);
    expect(count()).toBe(1);
  });

  test("BR21.9 requests of one item are isolated from another item and another session", () => {
    const a = cookingItem();
    const other = openWithGuest(fx, 1);
    const b = cookingItem(false, other);
    request(s.guest, a);
    expect(view(b).cancelRequested).toBe(false);
    expect(view(b).cancelRevision).toBe(0);
    expect(
      fx.database.db
        .select()
        .from(schema.itemProgress)
        .where(eq(schema.itemProgress.cancelRequested, true))
        .all(),
    ).toHaveLength(1);
  });

  test("BR22.6 closing a session closes its still-pending requests as 'closed' (state forced, guards bypassed)", () => {
    const a = cookingItem();
    const b = cookingItem(true);
    const other = openWithGuest(fx, 1);
    const c = cookingItem(false, other);
    request(s.guest, a);
    request(s.guest, b);
    request(other.guest, c);
    const events = captureEvents(fx);
    // Checkout would refuse (items not Served); closing directly forces the rare state the defence is for.
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    const rows = requestRows();
    const of = (item: OrderItemView) => rows.find((r) => r.orderItemId === item.orderItemId);
    expect(of(a)?.decision).toBe("closed");
    expect(of(b)?.decision).toBe("closed");
    expect(of(a)?.decidedAt).not.toBeNull();
    expect(of(a)?.decidedBy).toBeNull();
    expect(of(c)?.decision).toBeNull(); // another session is untouched
    expect(view(a)).toMatchObject({ cancelRequested: false, cancelRevision: 2, lastCancelDecision: null });
    expect(view(c).cancelRequested).toBe(true);
    // Events are published after the commit: two cancel.decided for the closed session, plus session.closed.
    const decided = events.filter((e) => e.type === "cancel.decided");
    expect(decided).toHaveLength(2);
    expect(decided.every((e) => (e.data as { decision: string }).decision === "closed")).toBe(true);
    expect(events.some((e) => e.type === "session.closed")).toBe(true);
  });

  test("BR22.6 closing a session without pending requests emits no cancel.decided", () => {
    cookingItem();
    const events = captureEvents(fx);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expect(events.filter((e) => e.type === "cancel.decided")).toHaveLength(0);
    expect(fx.core.tableSessions.getSession(fx.database.db, s.sessionId).status).toBe("closed");
  });
});
