import { beforeEach, describe, expect, test } from "bun:test";
import type { DomainError } from "@app/contracts";
import { nextStatus, ticketColumn } from "../src/kitchen-workflow/index.ts";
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

const board = () => fx.core.views.kitchenState(fx.database.db).tickets;

describe("U1 KitchenWorkflow", () => {
  test("BR6.1 an item goes New -> Cooking -> Ready -> Served, one step at a time, with the right roles", () => {
    const events = captureEvents(fx);
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    const cooking = advance(fx, fx.actors.kitchen, item);
    expect(cooking.status).toBe("Cooking");
    const ready = advance(fx, fx.actors.kitchen, cooking);
    expect(ready.status).toBe("Ready");
    const served = advance(fx, fx.actors.waiter, ready); // Ready -> Served is the Waiter's step
    expect(served.status).toBe("Served");
    expect(
      events
        .filter((e) => e.type === "item.changed")
        .map((e) => (e.data as { item: { status: string } }).item.status),
    ).toEqual(["Cooking", "Ready", "Served"]);
    expect(nextStatus("Served")).toBeNull();
  });

  test("BR6.1 FR4.4 every staff role may advance by default; a guest never does", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    expectDomainError(() => advance(fx, s.guest, item), "FORBIDDEN");
    const cooking = advance(fx, fx.actors.waiter, item); // Waiter may start cooking now
    const ready = advance(fx, fx.actors.manager, cooking);
    expect(advance(fx, fx.actors.owner, ready).status).toBe("Served");
  });

  test("BR6.2 an advance with an out-of-date expectedStatus or version gives STATUS_CONFLICT with the current item", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    advance(fx, fx.actors.kitchen, item);
    const error = expectDomainError(() => advance(fx, fx.actors.kitchen, item), "STATUS_CONFLICT");
    expect((error.details as { item: { status: string; version: number } }).item).toMatchObject({
      status: "Cooking",
      version: 2,
    });
    // Right status but stale version also conflicts.
    expectDomainError(
      () => advance(fx, fx.actors.kitchen, { ...item, status: "Cooking", version: 1 }),
      "STATUS_CONFLICT",
    );
  });

  test("BR6.3 a ticket sits in the column of its lowest status among the non-cancelled items", () => {
    expect(ticketColumn(["Served", "Ready", "Cooking"])).toBe("Cooking");
    expect(ticketColumn(["Served", "Cancelled"])).toBe("Served");
    expect(ticketColumn(["Cancelled"])).toBeNull();
    const placed = placeOrder(fx, s, [{ dish: 0 }, { dish: 1 }]);
    const [a, b] = placed.items;
    if (!a || !b) throw new Error("no items");
    expect(board()).toHaveLength(1);
    expect(board()[0]?.column).toBe("New");
    const aCooking = advance(fx, fx.actors.kitchen, a);
    expect(board()[0]?.column).toBe("New"); // b is still New
    advance(fx, fx.actors.kitchen, b);
    expect(board()[0]?.column).toBe("Cooking");
    advance(fx, fx.actors.kitchen, aCooking);
    expect(board()[0]?.column).toBe("Cooking"); // b is Cooking, a is Ready
    expect(board()[0]?.items).toHaveLength(2);
  });

  test("BR6.4 NFR13.1 the Served column shows today's tickets only, cut at 00:00 Vietnam time (UTC+7)", () => {
    // 2026-12-08 16:59:00Z = 23:59 on 8 Dec in Vietnam.
    fx.clock.set("2026-12-08T16:59:00.000Z");
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    let current = advance(fx, fx.actors.kitchen, item);
    current = advance(fx, fx.actors.kitchen, current);
    advance(fx, fx.actors.waiter, current); // Served at 23:59 VN
    fx.clock.set("2026-12-08T16:59:59.999Z");
    expect(board()[0]?.column).toBe("Served");
    fx.clock.set("2026-12-08T17:00:00.000Z"); // 00:00 on 9 Dec in Vietnam
    expect(board()).toHaveLength(0);
  });

  test("FR4.5 the board is readable as plain data; a role whose switch is off cannot change it", () => {
    placeOrder(fx, s, [{ dish: 0 }]);
    // The view needs no actor; the write path is the only place the switch matters.
    expect(board()).toHaveLength(1);
    const [item] = board()[0]?.items ?? [];
    if (!item) throw new Error("no item");
    fx.database.writeTx((tx) =>
      fx.core.kitchen.setBoardAccess(tx, fx.actors.owner, {
        Waiter: true,
        Kitchen: true,
        Manager: false,
        SuperAdmin: true,
      }),
    );
    expectDomainError(() => advance(fx, fx.actors.manager, item), "FORBIDDEN");
    expect(board()[0]?.items[0]?.status).toBe("New"); // nothing changed
  });

  test("BR6.1 U1 has no way back: Served and Cancelled items cannot advance, and Ready cannot be moved to New", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    let current = advance(fx, fx.actors.kitchen, item);
    current = advance(fx, fx.actors.kitchen, current);
    current = advance(fx, fx.actors.waiter, current);
    expect(current.status).toBe("Served");
    expectDomainError(() => advance(fx, fx.actors.kitchen, current), "STATUS_CONFLICT");
    // A request that claims the item is New again conflicts with the real state.
    expectDomainError(() => advance(fx, fx.actors.kitchen, { ...current, status: "New" }), "STATUS_CONFLICT");
    const [other] = placeOrder(fx, s, [{ dish: 1 }]).items;
    if (!other) throw new Error("no item");
    const cancelled = fx.database.writeTx((tx) =>
      fx.core.kitchen.cancelItem(tx, s.guest, other.orderItemId, {
        expectedStatus: "New",
        version: other.version,
      }),
    );
    expectDomainError(() => advance(fx, fx.actors.kitchen, cancelled), "STATUS_CONFLICT");
  });

  test("BR6.2 every change raises the version by one and moves statusChangedAt", () => {
    const [item] = placeOrder(fx, s, [{ dish: 0 }]).items;
    if (!item) throw new Error("no item");
    expect(item.version).toBe(1);
    fx.clock.advance(60_000);
    const cooking = advance(fx, fx.actors.kitchen, item);
    expect(cooking.version).toBe(2);
    expect(Date.parse(cooking.statusChangedAt) - Date.parse(item.statusChangedAt)).toBe(60_000);
    const ready = advance(fx, fx.actors.kitchen, cooking);
    expect(ready.version).toBe(3);
    const unknown = (() => {
      try {
        advance(fx, fx.actors.kitchen, { orderItemId: "nope", status: "New", version: 1 });
      } catch (error) {
        return error as DomainError;
      }
      return null;
    })();
    expect(unknown?.code).toBe("NOT_FOUND");
  });
});
