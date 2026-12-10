import { beforeEach, describe, expect, test } from "bun:test";
import { DomainError, type OrderItemView } from "@app/contracts";
import { schema } from "@app/db";
import type { CheckoutStep } from "../src/checkout/index.ts";
import { assertCheckoutInvariants, confirm, sessionWith, snapshot } from "./checkout-scenario.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { captureEvents } from "./scenario.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});

/** The richest state: Served, Take away (with a pending request), Cancel (with a pending request). */
function rich() {
  const { s, items } = sessionWith(fx, [
    { dish: 0, to: "Served" },
    { dish: 5, to: "Cooking" },
    { dish: 3, to: "Ready" },
  ]);
  const [, tea, rolls] = items as [OrderItemView, OrderItemView, OrderItemView];
  for (const item of [tea, rolls])
    fx.database.writeTx((tx) =>
      fx.core.kitchen.requestCancel(tx, fx.actors.waiter, item.orderItemId, {
        expectedStatus: item.status as "Cooking" | "Ready",
        version: item.version,
      }),
    );
  return {
    s,
    decisions: [
      { orderItemId: tea.orderItemId, choice: "takeAway" as const },
      { orderItemId: rolls.orderItemId, choice: "cancel" as const },
    ],
  };
}

const failures: unknown[] = [];
beforeEach(() => {
  failures.length = 0;
  fx.core.checkout.hooks.onFailed = (e) => failures.push(e);
});

describe("U6 Checkout rollback (NFR4.22, BR41.2)", () => {
  for (const step of ["apply", "record", "close"] as CheckoutStep[]) {
    test(`an unexpected error after step "${step}" leaves every table as before, emits nothing and says CHECKOUT_FAILED`, () => {
      const { s, decisions } = rich();
      const before = snapshot(fx);
      const events = captureEvents(fx);
      fx.core.checkout.hooks.afterStep = (at) => {
        if (at === step) throw new Error("disk full: secret-sql-text");
      };
      let thrown: unknown;
      try {
        confirm(fx, s.sessionId, decisions);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainError);
      expect(thrown).toMatchObject({
        code: "CHECKOUT_FAILED",
        status: 500,
        message: "Checkout failed. Nothing was changed.",
      });
      expect(JSON.stringify((thrown as DomainError).toEnvelope("r1"))).not.toContain("secret-sql-text");
      expect(snapshot(fx)).toBe(before);
      expect(events).toHaveLength(0);
      expect(failures).toHaveLength(1);
      expect((failures[0] as Error).message).toContain("disk full");
      // The same request works once the fault is gone, and the end state is consistent.
      fx.core.checkout.hooks.afterStep = undefined;
      expect(confirm(fx, s.sessionId, decisions).result.total).toBe(65000 + 10000);
      assertCheckoutInvariants(fx, s.sessionId);
    });
  }

  test("an error thrown by closeSession itself (after the record was written) rolls the record back", () => {
    const { s, decisions } = rich();
    const before = snapshot(fx);
    const real = fx.core.tableSessions.closeSession.bind(fx.core.tableSessions);
    fx.core.tableSessions.closeSession = () => {
      throw new Error("io error");
    };
    expect(() => confirm(fx, s.sessionId, decisions)).toThrow("Checkout failed. Nothing was changed.");
    expect(snapshot(fx)).toBe(before);
    expect(fx.database.db.select().from(schema.checkoutRecord).all()).toHaveLength(0);
    fx.core.tableSessions.closeSession = real;
    confirm(fx, s.sessionId, decisions);
    assertCheckoutInvariants(fx, s.sessionId);
  });

  test("an error inside KitchenWorkflow halfway through the batch rolls back the first change too", () => {
    const { s, decisions } = rich();
    const before = snapshot(fx);
    const real = fx.core.kitchen.toView.bind(fx.core.kitchen);
    let failedAfterWrites = false;
    // toView runs for the batched events at the very end of apply: fail there, after rows were already updated.
    fx.core.kitchen.toView = (db, rows) => {
      const cancelled = db
        .select()
        .from(schema.itemProgress)
        .all()
        .some((r) => r.status === "Cancelled");
      if (cancelled && rows.length === decisions.length) {
        failedAfterWrites = true;
        throw new Error("boom");
      }
      return real(db, rows);
    };
    expect(() => confirm(fx, s.sessionId, decisions)).toThrow("Checkout failed");
    fx.core.kitchen.toView = real;
    expect(failedAfterWrites).toBe(true);
    expect(snapshot(fx)).toBe(before);
  });

  test("a failing onFailed hook never hides CHECKOUT_FAILED", () => {
    const { s, decisions } = rich();
    fx.core.checkout.hooks.onFailed = () => {
      throw new Error("logger down");
    };
    fx.core.checkout.hooks.afterStep = () => {
      throw new Error("first");
    };
    expect(() => confirm(fx, s.sessionId, decisions)).toThrow("Checkout failed. Nothing was changed.");
  });

  test("the failed attempt does not count as a checkout: no record, QR codes still usable, a guest can still order", () => {
    const { s, decisions } = rich();
    fx.core.checkout.hooks.afterStep = (at) => {
      if (at === "close") throw new Error("late");
    };
    expect(() => confirm(fx, s.sessionId, decisions)).toThrow();
    const codes = fx.database.db.select().from(schema.joinCode).all();
    expect(codes.some((c) => c.invalidatedAt)).toBe(false);
    expect(fx.database.db.select().from(schema.tableSession).get()?.status).toBe("open");
  });
});
