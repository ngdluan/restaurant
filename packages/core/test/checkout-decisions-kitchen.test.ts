import { beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { ticketColumn } from "../src/kitchen-workflow/index.ts";
import { sessionWith } from "./checkout-scenario.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents, expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});

const apply = (
  sessionId: string,
  decisions: { orderItemId: string; choice: "takeAway" | "cancel" }[],
  actor = fx.actors.manager,
) => fx.database.writeTx((tx) => fx.core.kitchen.applyCheckoutDecisions(tx, actor, sessionId, decisions));
const row = (id: string) =>
  fx.database.db.select().from(schema.itemProgress).where(eq(schema.itemProgress.orderItemId, id)).get();
const requestCancel = (item: OrderItemView) =>
  fx.database.writeTx((tx) =>
    fx.core.kitchen.requestCancel(tx, fx.actors.waiter, item.orderItemId, {
      expectedStatus: item.status as "Cooking" | "Ready",
      version: item.version,
    }),
  );

describe("U6 KitchenWorkflow.applyCheckoutDecisions (C14)", () => {
  test("BR40.1 takeAway turns the flag on, bumps the version, keeps status and remakeCount, emits item.changed", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "Cooking" }]);
    const [item] = items as [OrderItemView];
    const events = captureEvents(fx);
    expect(apply(s.sessionId, [{ orderItemId: item.orderItemId, choice: "takeAway" }])).toEqual({
      takeAway: 1,
      cancel: 0,
      superseded: 0,
    });
    const after = row(item.orderItemId);
    expect(after).toMatchObject({
      takeAway: true,
      status: "Cooking",
      remakeCount: 0,
      version: item.version + 1,
    });
    expect(after?.statusChangedAt).toBe(item.statusChangedAt);
    expect(events.map((e) => e.type)).toEqual(["item.changed"]);
    expect(events[0]?.data).toMatchObject({ item: { orderItemId: item.orderItemId, takeAway: true } });
    expect(events[0]?.channels).toEqual(
      expect.arrayContaining(["kitchen", "staff", `session:${s.sessionId}`]),
    );
  });

  test("BR40.2 cancel sends a New, Cooking or Ready item to Cancelled at once and its ticket leaves K1", () => {
    const { s, items } = sessionWith(fx, [
      { dish: 0, to: "New" },
      { dish: 1, to: "Cooking" },
      { dish: 2, to: "Ready" },
    ]);
    const events = captureEvents(fx);
    const counts = apply(
      s.sessionId,
      items.map((i) => ({ orderItemId: i.orderItemId, choice: "cancel" as const })),
    );
    expect(counts).toEqual({ takeAway: 0, cancel: 3, superseded: 0 });
    for (const item of items) {
      expect(row(item.orderItemId)).toMatchObject({ status: "Cancelled", version: item.version + 1 });
    }
    expect(events.filter((e) => e.type === "item.changed")).toHaveLength(3);
    expect(ticketColumn(items.map(() => "Cancelled"))).toBeNull();
    expect(fx.core.views.kitchenState(fx.database.db).tickets).toHaveLength(0);
  });

  test("BR40.3 a pending cancel request is closed superseded before the item is cancelled (one cancel.decided)", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "Cooking" }]);
    const [item] = items as [OrderItemView];
    const request = requestCancel(item);
    const events = captureEvents(fx);
    const counts = apply(s.sessionId, [{ orderItemId: item.orderItemId, choice: "cancel" }]);
    expect(counts.superseded).toBe(1);
    const closed = fx.database.db
      .select()
      .from(schema.cancelRequest)
      .where(eq(schema.cancelRequest.cancelRequestId, request.cancelRequestId))
      .get();
    expect(closed?.decision).toBe("superseded");
    expect(row(item.orderItemId)).toMatchObject({ status: "Cancelled", cancelRequested: false });
    // BR44.1: cancel.decided first, then item.changed; exactly one of each.
    expect(events.map((e) => e.type)).toEqual(["cancel.decided", "item.changed"]);
    expect(events[0]?.data).toMatchObject({ decision: "superseded" });
  });

  test("BR40.3 a pending request on a Take away item is superseded too and the item keeps running", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "Ready" }]);
    const [item] = items as [OrderItemView];
    requestCancel(item);
    apply(s.sessionId, [{ orderItemId: item.orderItemId, choice: "takeAway" }]);
    expect(fx.database.db.select().from(schema.cancelRequest).get()?.decision).toBe("superseded");
    expect(row(item.orderItemId)).toMatchObject({ status: "Ready", takeAway: true, cancelRequested: false });
  });

  test("BR40.3 requests of items without a decision (already Served) are not left pending either", () => {
    const { s, items } = sessionWith(fx, [
      { dish: 0, to: "Cooking" },
      { dish: 1, to: "Cooking" },
    ]);
    const [a, b] = items as [OrderItemView, OrderItemView];
    requestCancel(a);
    requestCancel(b);
    const counts = apply(s.sessionId, [
      { orderItemId: a.orderItemId, choice: "takeAway" },
      { orderItemId: b.orderItemId, choice: "cancel" },
    ]);
    expect(counts).toEqual({ takeAway: 1, cancel: 1, superseded: 2 });
    expect(fx.core.kitchen.pendingCounts(fx.database.db, [s.sessionId]).size).toBe(0);
  });

  test("BR39.1 only Manager and SuperAdmin may call it; Waiter and Kitchen get FORBIDDEN and nothing changes", () => {
    const { s, items } = sessionWith(fx, [{ dish: 0, to: "New" }]);
    const [item] = items as [OrderItemView];
    for (const actor of [fx.actors.waiter, fx.actors.kitchen, s.guest])
      expectDomainError(
        () => apply(s.sessionId, [{ orderItemId: item.orderItemId, choice: "cancel" }], actor),
        "FORBIDDEN",
      );
    expect(row(item.orderItemId)?.status).toBe("New");
    expect(
      apply(s.sessionId, [{ orderItemId: item.orderItemId, choice: "cancel" }], fx.actors.owner).cancel,
    ).toBe(1);
  });

  test("a Served item or one of another session cannot be changed: STATUS_CONFLICT / NOT_FOUND, tx rolled back", () => {
    const a = sessionWith(fx, [
      { dish: 0, to: "Cooking" },
      { dish: 1, to: "Served" },
    ]);
    const b = sessionWith(fx, [{ dish: 2, to: "New" }], 1);
    const [cooking, served] = a.items as [OrderItemView, OrderItemView];
    const [foreign] = b.items as [OrderItemView];
    expectDomainError(
      () =>
        apply(a.s.sessionId, [
          { orderItemId: cooking.orderItemId, choice: "cancel" },
          { orderItemId: served.orderItemId, choice: "cancel" },
        ]),
      "STATUS_CONFLICT",
    );
    expectDomainError(
      () => apply(a.s.sessionId, [{ orderItemId: foreign.orderItemId, choice: "cancel" }]),
      "NOT_FOUND",
    );
    // The first decision of the failed batch was rolled back with it.
    expect(row(cooking.orderItemId)?.status).toBe("Cooking");
    expect(row(foreign.orderItemId)?.status).toBe("New");
  });

  test("NFR6.51 no file of the ApiLayer or the web app refers to applyCheckoutDecisions", async () => {
    const root = new URL("../../../apps/", import.meta.url).pathname;
    const files = [...new Bun.Glob("**/src/**/*.{ts,tsx}").scanSync({ cwd: root })];
    expect(files.length).toBeGreaterThan(20);
    for (const file of files)
      expect(await Bun.file(`${root}${file}`).text(), file).not.toContain("applyCheckoutDecisions");
  });
});
