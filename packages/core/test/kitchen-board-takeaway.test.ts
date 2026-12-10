import { beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { advance, type OpenedSession, openWithGuest, placeOrder } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const tickets = () => fx.core.views.kitchenState(fx.database.db).tickets;

function servedTakeAway(): OrderItemView {
  let item = placeOrder(fx, s, [{ dish: 0 }]).items[0] as OrderItemView;
  item = advance(fx, fx.actors.kitchen, item);
  item = advance(fx, fx.actors.kitchen, item);
  item = advance(fx, fx.actors.waiter, item);
  // U6 marks Take away; U5 only reads the flag.
  fx.database.db
    .update(schema.itemProgress)
    .set({ takeAway: true })
    .where(eq(schema.itemProgress.orderItemId, item.orderItemId))
    .run();
  fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
  return item;
}
const back = (item: OrderItemView) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.revert(tx, fx.actors.kitchen, item.orderItemId, {
      expectedStatus: item.status,
      version: item.version,
    }),
  );

describe("U5 board Take away branch", () => {
  test("BR23.7 a Take away item sent back to New of a closed session stays on K1", () => {
    let item = servedTakeAway();
    item = back(item); // Ready
    item = back(item); // Cooking
    item = back(item); // New
    expect(item.status).toBe("New");
    const t = tickets();
    expect(t).toHaveLength(1);
    expect(t[0]?.column).toBe("New");
    expect(t[0]?.items[0]?.orderItemId).toBe(item.orderItemId);
  });

  test("BR23.7 without the Take away flag the same item of a closed session leaves the board", () => {
    const item = servedTakeAway();
    fx.database.db
      .update(schema.itemProgress)
      .set({ takeAway: false })
      .where(eq(schema.itemProgress.orderItemId, item.orderItemId))
      .run();
    let current = item;
    for (let i = 0; i < 3; i++) current = back(current);
    expect(current.status).toBe("New");
    expect(tickets()).toHaveLength(0);
  });

  test("BR23.7 a served Take away item of a closed session does not clutter the New, Cooking or Ready columns", () => {
    servedTakeAway();
    // Served today still shows in its own column (BR6.4); nothing else appears.
    expect(tickets().map((t) => t.column)).toEqual(["Served"]);
  });

  test("AC5.1.2 placedByLabel of an order the Waiter placed for the guest reaches the ticket (AC5.1.2)", () => {
    const waiterActor = fx.actors.waiter;
    placeOrder(fx, s, [{ dish: 1 }], crypto.randomUUID(), waiterActor);
    const t = tickets();
    expect(t[0]?.placedByLabel).toBe(`${waiterActor.kind === "staff" ? waiterActor.displayName : ""}`);
  });
});
