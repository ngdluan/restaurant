import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  bodyLimitFor,
  CancelDecisionBodySchema,
  KitchenChannelStateSchema,
  OrderItemViewSchema,
  policyAllows,
  SMALL_BODY_BYTES,
  X_ROLES,
} from "../src/index.ts";

describe("U5 contracts", () => {
  test("BR24.7 CancelDecisionBody accepts approved/rejected with an integer version only", () => {
    expect(Value.Check(CancelDecisionBodySchema, { decision: "approved", version: 3 })).toBe(true);
    expect(Value.Check(CancelDecisionBodySchema, { decision: "rejected", version: 1 })).toBe(true);
    expect(Value.Check(CancelDecisionBodySchema, { decision: "expired", version: 1 })).toBe(false);
    expect(Value.Check(CancelDecisionBodySchema, { decision: "approved", version: "1" })).toBe(false);
    expect(Value.Check(CancelDecisionBodySchema, { decision: "approved" })).toBe(false);
    expect(Value.Check(CancelDecisionBodySchema, { decision: "approved", version: 1, extra: 1 })).toBe(false);
  });

  test("NFR6.31 the three U5 write routes have an 8 KB body limit", () => {
    for (const [method, path] of [
      ["POST", "/items/{orderItemId}/revert"],
      ["POST", "/items/{orderItemId}/remake"],
      ["POST", "/cancel-requests/{cancelRequestId}/decision"],
    ] as const)
      expect(bodyLimitFor(method, path), path).toBe(SMALL_BODY_BYTES);
  });

  test("FR4.4 revert and remake are open to every staff role (the board switch decides) and never to a guest", () => {
    for (const op of ["POST /items/{orderItemId}/revert", "POST /items/{orderItemId}/remake"] as const) {
      expect([...X_ROLES[op]]).toEqual(["SA", "M", "W", "K"]);
      expect(policyAllows("Manager", op)).toBe(true);
      expect(policyAllows("Guest", op)).toBe(false);
    }
  });

  test("FR4.6 every staff role reaches the cancel decision route; a guest never does", () => {
    const op = "POST /cancel-requests/{cancelRequestId}/decision" as const;
    expect([...X_ROLES[op]]).toEqual(["SA", "M", "W", "K"]);
    for (const role of ["Waiter", "Kitchen", "Manager", "SuperAdmin"] as const)
      expect(policyAllows(role, op), role).toBe(true);
    expect(policyAllows("Guest", op)).toBe(false);
  });

  test("FR4.2 FR4.3 FR2.2 staff read their own board switch; the old kitchen-access routes are gone, the matrix routes are SuperAdmin and Manager by default", () => {
    expect([...X_ROLES["GET /kitchen/access"]]).toEqual(["SA", "M", "W", "K"]);
    expect(Object.keys(X_ROLES)).not.toContain("GET /admin/kitchen-access");
    expect(Object.keys(X_ROLES)).not.toContain("PUT /admin/kitchen-access");
    for (const op of ["GET /admin/permissions", "PUT /admin/permissions"] as const) {
      expect([...X_ROLES[op]]).toEqual(["SA", "M"]);
      expect(policyAllows("Waiter", op)).toBe(false);
      expect(policyAllows("Kitchen", op)).toBe(false);
    }
  });
});

describe("FR6/FR7 kitchen contract additions", () => {
  const base = {
    orderItemId: "i",
    orderId: "o",
    sessionId: "s",
    dishName: "Pho",
    unitPrice: 1,
    imageUrl: null,
    quantity: 1,
    note: "",
    status: "Ready",
    version: 1,
    cancelRequested: false,
    takeAway: false,
    remakeCount: 0,
    placedByLabel: "g",
    ticketLabel: "T",
    orderedAt: "2026-12-10T02:00:00.000Z",
    statusChangedAt: "2026-12-10T02:00:00.000Z",
  };
  test("FR7 an item accepts cookingStartedAt and readyAt as text or null, and stays valid without them", () => {
    expect(Value.Check(OrderItemViewSchema, base)).toBe(true);
    expect(Value.Check(OrderItemViewSchema, { ...base, cookingStartedAt: null, readyAt: null })).toBe(true);
    expect(
      Value.Check(OrderItemViewSchema, {
        ...base,
        cookingStartedAt: "2026-12-10T02:10:00.000Z",
        readyAt: "x",
      }),
    ).toBe(true);
    expect(Value.Check(OrderItemViewSchema, { ...base, readyAt: 5 })).toBe(false);
  });
  test("FR6.1 the kitchen state accepts cancelledToday (a list of items) and stays valid without it", () => {
    expect(Value.Check(KitchenChannelStateSchema, { tickets: [] })).toBe(true);
    expect(
      Value.Check(KitchenChannelStateSchema, {
        tickets: [],
        cancelledToday: [{ ...base, status: "Cancelled" }],
      }),
    ).toBe(true);
    expect(Value.Check(KitchenChannelStateSchema, { tickets: [], cancelledToday: [{ nope: 1 }] })).toBe(
      false,
    );
  });
});
