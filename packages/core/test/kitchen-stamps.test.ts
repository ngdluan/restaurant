import { beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { stampsFor } from "../src/kitchen-workflow/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { advance, type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const at = (minutes: number) =>
  new Date(Date.parse("2026-12-08T02:00:00.000Z") + minutes * 60_000).toISOString();
const tick = (minutes: number) => fx.clock.set(at(minutes));
const place = () => placeOrder(fx, s, [{ dish: 0 }]).items[0] as OrderItemView;
const cmd = (item: OrderItemView) => ({ expectedStatus: item.status, version: item.version });
const revert = (item: OrderItemView) =>
  fx.database.writeTx((tx) => fx.core.kitchen.revert(tx, fx.actors.kitchen, item.orderItemId, cmd(item)));
const remake = (item: OrderItemView) =>
  fx.database.writeTx((tx) => fx.core.kitchen.remake(tx, fx.actors.kitchen, item.orderItemId, cmd(item)));
const stamps = (item: OrderItemView) => ({ cookingStartedAt: item.cookingStartedAt, readyAt: item.readyAt });

describe("FR7.2 cooking-start and ready stamps", () => {
  test("a new item has no stamps; Cooking sets the start, Ready sets the finish, Served keeps both", () => {
    const item = place();
    expect(stamps(item)).toEqual({ cookingStartedAt: null, readyAt: null });
    tick(10);
    const cooking = advance(fx, fx.actors.kitchen, item);
    expect(stamps(cooking)).toEqual({ cookingStartedAt: at(10), readyAt: null });
    tick(25);
    const ready = advance(fx, fx.actors.kitchen, cooking);
    expect(stamps(ready)).toEqual({ cookingStartedAt: at(10), readyAt: at(25) });
    tick(40);
    const served = advance(fx, fx.actors.waiter, ready);
    expect(stamps(served)).toEqual({ cookingStartedAt: at(10), readyAt: at(25) });
  });

  test("back from Ready to Cooking clears only the finish; back to New clears both", () => {
    tick(10);
    const cooking = advance(fx, fx.actors.kitchen, place());
    tick(20);
    const ready = advance(fx, fx.actors.kitchen, cooking);
    tick(30);
    const back = revert(ready);
    expect(back.status).toBe("Cooking");
    expect(stamps(back)).toEqual({ cookingStartedAt: at(10), readyAt: null });
    expect(stamps(revert(back))).toEqual({ cookingStartedAt: null, readyAt: null });
  });

  test("remake from Served restarts cooking now and clears the finish", () => {
    tick(10);
    let item = advance(fx, fx.actors.kitchen, place());
    tick(20);
    item = advance(fx, fx.actors.kitchen, item);
    tick(30);
    item = advance(fx, fx.actors.waiter, item);
    tick(50);
    const remade = remake(item);
    expect(remade.status).toBe("Cooking");
    expect(stamps(remade)).toEqual({ cookingStartedAt: at(50), readyAt: null });
    tick(60);
    expect(stamps(advance(fx, fx.actors.kitchen, remade))).toEqual({
      cookingStartedAt: at(50),
      readyAt: at(60),
    });
  });

  test("back from Served to Ready keeps the finish the item already has", () => {
    tick(10);
    let item = advance(fx, fx.actors.kitchen, place());
    tick(20);
    item = advance(fx, fx.actors.kitchen, item);
    tick(30);
    item = advance(fx, fx.actors.waiter, item);
    tick(35);
    expect(stamps(revert(item))).toEqual({ cookingStartedAt: at(10), readyAt: at(20) });
  });

  test("a row older than the stamps still records the Ready time (its start time stays blank)", () => {
    const item = place();
    const cooking = advance(fx, fx.actors.kitchen, item);
    fx.database.db
      .update(schema.itemProgress)
      .set({ cookingStartedAt: null })
      .where(eq(schema.itemProgress.orderItemId, item.orderItemId))
      .run(); // a legacy row: Cooking without a start stamp
    tick(15);
    const ready = advance(fx, fx.actors.kitchen, cooking);
    expect(stamps(ready)).toEqual({ cookingStartedAt: null, readyAt: at(15) });
  });

  test("stampsFor leaves Served and Cancelled alone", () => {
    const row = { status: "Ready" as const, cookingStartedAt: at(1) };
    expect(stampsFor(row, "Served", at(2), false)).toEqual({});
    expect(stampsFor(row, "Cancelled", at(2), false)).toEqual({});
  });

  test("the stamps reach the board view of the item", () => {
    tick(5);
    advance(fx, fx.actors.kitchen, place());
    const [shown] = fx.core.views.kitchenState(fx.database.db).tickets.flatMap((t) => t.items);
    expect(shown?.cookingStartedAt).toBe(at(5));
  });
});
