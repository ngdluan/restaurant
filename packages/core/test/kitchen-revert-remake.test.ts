import { beforeEach, describe, expect, test } from "bun:test";
import type { Actor, DomainEvent, OrderItemView } from "@app/contracts";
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

function itemAt(status: "New" | "Cooking" | "Ready" | "Served"): OrderItemView {
  let item = placeOrder(fx, s, [{ dish: 0 }]).items[0] as OrderItemView;
  if (status === "New") return item;
  item = advance(fx, fx.actors.kitchen, item);
  if (status === "Cooking") return item;
  item = advance(fx, fx.actors.kitchen, item);
  if (status === "Ready") return item;
  return advance(fx, fx.actors.waiter, item);
}
const revert = (actor: Actor, item: OrderItemView, expected = item.status) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.revert(tx, actor, item.orderItemId, { expectedStatus: expected, version: item.version }),
  );
const remake = (actor: Actor, item: OrderItemView, expected = item.status) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.remake(tx, actor, item.orderItemId, { expectedStatus: expected, version: item.version }),
  );
const view = (item: OrderItemView) =>
  fx.core.kitchen.toView(
    fx.database.db,
    fx.core.kitchen.getItems(fx.database.db, [item.orderItemId]),
  )[0] as OrderItemView;

describe("U5 revert", () => {
  test("BR23.1 Kitchen goes back one step at a time: Served -> Ready -> Cooking -> New", () => {
    const events = captureEvents(fx);
    let item = itemAt("Served");
    const chain: string[] = [];
    for (let i = 0; i < 3; i++) {
      item = revert(fx.actors.kitchen, item);
      chain.push(item.status);
    }
    expect(chain).toEqual(["Ready", "Cooking", "New"]);
    expect(item.version).toBe(1 + 3 + 3); // 3 forward steps from creation, then 3 back
    expect(events.filter((e: DomainEvent) => e.type === "item.changed")).toHaveLength(6);
  });

  test("FR4.4 a Waiter may take any step back now (Served -> Ready and Ready -> Cooking)", () => {
    expect(revert(fx.actors.waiter, itemAt("Served")).status).toBe("Ready");
    expect(revert(fx.actors.waiter, itemAt("Ready")).status).toBe("Cooking");
  });

  test("BR23.1 FR4.4 a guest never reverts, and neither does a role whose switch is off", () => {
    const item = itemAt("Served");
    expectDomainError(() => revert(s.guest, item), "FORBIDDEN");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.setBoardAccess(tx, fx.actors.owner, {
        Waiter: true,
        Kitchen: true,
        Manager: false,
        SuperAdmin: false,
      }),
    );
    for (const actor of [fx.actors.manager, fx.actors.owner])
      expectDomainError(() => revert(actor, item), "FORBIDDEN");
    expect(view(item).status).toBe("Served");
  });

  test("BR23.2 a New item has nothing to go back to (400 on expectedStatus); a Cancelled one is a 409", () => {
    const item = itemAt("New");
    const error = expectDomainError(() => revert(fx.actors.kitchen, item), "VALIDATION_FAILED");
    expect(error.details).toMatchObject({ fields: { expectedStatus: "Nothing to go back to" } });
    const cancelled = fx.database.writeTx((tx) =>
      fx.core.kitchen.cancelItem(tx, s.guest, item.orderItemId, {
        expectedStatus: "New",
        version: item.version,
      }),
    );
    const conflict = expectDomainError(() => revert(fx.actors.kitchen, cancelled), "STATUS_CONFLICT");
    expect(conflict.message).toBe("This item was cancelled");
  });

  test("BR23.4 a stale command loses: the second of two reverts gets STATUS_CONFLICT with the current item", () => {
    const item = itemAt("Served");
    revert(fx.actors.waiter, item);
    const error = expectDomainError(() => revert(fx.actors.kitchen, item), "STATUS_CONFLICT");
    expect(error.message).toBe("This item is already Ready");
    expect((error.details as { item: OrderItemView }).item.status).toBe("Ready");
  });

  test("BR23.6 Ready -> Cooking keeps a pending cancel request and its flag", () => {
    const item = itemAt("Ready");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, s.guest, item.orderItemId, {
        expectedStatus: "Ready",
        version: item.version,
      }),
    );
    const back = revert(fx.actors.kitchen, view(item));
    expect(back).toMatchObject({ status: "Cooking", cancelRequested: true });
    expect(back.cancelRequest).toBeDefined();
  });

  test("BR23.6 Cooking -> New expires the pending cancel request in the same transaction", () => {
    const item = itemAt("Cooking");
    const made = fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, s.guest, item.orderItemId, {
        expectedStatus: "Cooking",
        version: item.version,
      }),
    );
    const events = captureEvents(fx);
    const back = revert(fx.actors.kitchen, view(item));
    expect(back).toMatchObject({ status: "New", cancelRequested: false, lastCancelDecision: null });
    expect(events.map((e: DomainEvent) => e.type)).toEqual(["cancel.decided", "item.changed"]);
    expect(events[0]?.data).toMatchObject({ cancelRequestId: made.cancelRequestId, decision: "expired" });
  });

  test("BR23.5 revert does not need an open session (Take away after checkout)", () => {
    const item = itemAt("Served");
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expect(revert(fx.actors.kitchen, item).status).toBe("Ready");
  });
});

describe("U5 remake", () => {
  test("BR23.3 Remake sends a Ready or Served item to Cooking, counts it and keeps price and quantity", () => {
    const served = itemAt("Served");
    const once = remake(fx.actors.waiter, served);
    expect(once).toMatchObject({
      status: "Cooking",
      remakeCount: 1,
      unitPrice: served.unitPrice,
      quantity: served.quantity,
    });
    const ready = advance(fx, fx.actors.kitchen, once);
    const twice = remake(fx.actors.kitchen, ready);
    expect(twice).toMatchObject({ status: "Cooking", remakeCount: 2, version: ready.version + 1 });
  });

  test("BR23.3 New and Cooking are a 400 on expectedStatus; Cancelled is a 409", () => {
    for (const status of ["New", "Cooking"] as const) {
      const error = expectDomainError(() => remake(fx.actors.kitchen, itemAt(status)), "VALIDATION_FAILED");
      expect(error.details).toHaveProperty("fields.expectedStatus");
    }
    const fresh = itemAt("New");
    const cancelled = fx.database.writeTx((tx) =>
      fx.core.kitchen.cancelItem(tx, s.guest, fresh.orderItemId, { expectedStatus: "New", version: 1 }),
    );
    expectDomainError(() => remake(fx.actors.kitchen, cancelled), "STATUS_CONFLICT");
  });

  test("BR23.3 FR4.4 a guest and a role whose switch is off cannot remake", () => {
    const item = itemAt("Ready");
    expectDomainError(() => remake(s.guest, item), "FORBIDDEN");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.setBoardAccess(tx, fx.actors.owner, {
        Waiter: true,
        Kitchen: true,
        Manager: false,
        SuperAdmin: false,
      }),
    );
    for (const actor of [fx.actors.manager, fx.actors.owner])
      expectDomainError(() => remake(actor, item), "FORBIDDEN");
  });

  test("BR23.6 Remake keeps a pending cancel request", () => {
    const item = itemAt("Ready");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, s.guest, item.orderItemId, {
        expectedStatus: "Ready",
        version: item.version,
      }),
    );
    const out = remake(fx.actors.kitchen, view(item));
    expect(out).toMatchObject({ status: "Cooking", cancelRequested: true, remakeCount: 1 });
  });

  test("BR23.5 Remake works on a closed session and a stale version is a STATUS_CONFLICT", () => {
    const item = itemAt("Served");
    expectDomainError(
      () =>
        fx.database.writeTx((tx) =>
          fx.core.kitchen.remake(tx, fx.actors.kitchen, item.orderItemId, {
            expectedStatus: "Served",
            version: item.version - 1,
          }),
        ),
      "STATUS_CONFLICT",
    );
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expect(remake(fx.actors.kitchen, item).status).toBe("Cooking");
  });
});
