import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  AddedBySchema,
  bodyLimitFor,
  CartLineSchema,
  DomainError,
  ERROR_CODES,
  ERROR_MESSAGE,
  ERROR_STATUS,
  ItemCommandSchema,
  OrderItemViewSchema,
  policyAllows,
  SMALL_BODY_BYTES,
  X_ROLES,
} from "../src/index.ts";

describe("U4 contracts", () => {
  test("BR21.3, BR21.8 the two new error codes exist, are 409 and carry the specified messages", () => {
    for (const code of ["CANCEL_ALREADY_REQUESTED", "CANCEL_REQUEST_CLOSED"] as const) {
      expect(ERROR_CODES).toContain(code);
      expect(ERROR_STATUS[code]).toBe(409);
    }
    expect(ERROR_MESSAGE.CANCEL_ALREADY_REQUESTED).toBe("A cancel request is already pending for this item");
    expect(new DomainError("CANCEL_REQUEST_CLOSED", { decision: "approved" }).toEnvelope().message).toBe(
      "This cancel request is already closed",
    );
  });

  test("the cart and order error codes of the contract are all present", () => {
    for (const code of ["CART_CHANGED", "DISH_UNAVAILABLE", "CART_LINE_REMOVED"] as const)
      expect(ERROR_CODES).toContain(code);
  });

  test("NFR6.25 the small guest write routes have an 8 KB body limit; others keep the default", () => {
    expect(SMALL_BODY_BYTES).toBe(8 * 1024);
    for (const [method, path] of [
      ["POST", "/sessions/{sessionId}/cart/lines"],
      ["PATCH", "/sessions/{sessionId}/cart/lines/{cartLineId}"],
      ["POST", "/sessions/{sessionId}/orders"],
      ["POST", "/items/{orderItemId}/cancel-requests"],
      ["POST", "/cancel-requests/{cancelRequestId}/withdraw"],
    ] as const) {
      expect(bodyLimitFor(method, path), `${method} ${path}`).toBe(SMALL_BODY_BYTES);
    }
    expect(bodyLimitFor("POST", "/sessions")).toBeGreaterThan(SMALL_BODY_BYTES);
  });

  test("BR21.8 the withdraw route is open to SA, M, W and the guest, and closed to Kitchen", () => {
    const op = "POST /cancel-requests/{cancelRequestId}/withdraw" as const;
    expect([...X_ROLES[op]]).toEqual(["SA", "M", "W", "G"]);
    expect(policyAllows("Guest", op)).toBe(true);
    expect(policyAllows("Waiter", op)).toBe(true);
    expect(policyAllows("Kitchen", op)).toBe(false);
  });

  test("BR21.7 ItemCommand accepts an optional note of at most 200 characters", () => {
    const base = { expectedStatus: "Cooking", version: 1 };
    expect(Value.Check(ItemCommandSchema, base)).toBe(true);
    expect(Value.Check(ItemCommandSchema, { ...base, note: "x".repeat(200) })).toBe(true);
    expect(Value.Check(ItemCommandSchema, { ...base, note: "x".repeat(201) })).toBe(false);
  });

  test("BR20.7 CartLine carries addedBy as a label, and OrderItemView cancel fields are optional", () => {
    expect(Value.Check(AddedBySchema, { kind: "device", label: "Guest 2" })).toBe(true);
    expect(Value.Check(AddedBySchema, { kind: "robot", label: "x" })).toBe(false);
    const line = {
      cartLineId: "l1",
      dishId: "d1",
      dishName: "Pho",
      unitPrice: 1000,
      quantity: 1,
      note: "",
    };
    expect(Value.Check(CartLineSchema, line)).toBe(false); // addedBy is required on the wire
    expect(Value.Check(CartLineSchema, { ...line, addedBy: { kind: "staff", label: "Waiter" } })).toBe(true);
    const item = {
      orderItemId: "i",
      orderId: "o",
      sessionId: "s",
      dishName: "Pho",
      unitPrice: 1,
      imageUrl: null,
      quantity: 1,
      note: "",
      status: "Cooking",
      version: 2,
      cancelRequested: true,
      takeAway: false,
      remakeCount: 0,
      placedByLabel: "x",
      ticketLabel: "1-A",
      orderedAt: "t",
      statusChangedAt: "t",
    };
    expect(Value.Check(OrderItemViewSchema, item)).toBe(true);
    expect(
      Value.Check(OrderItemViewSchema, {
        ...item,
        cancelRevision: 1,
        lastCancelDecision: "rejected",
        cancelRequest: { cancelRequestId: "c", requestedByLabel: "Guest 1", requestedAt: "t" },
      }),
    ).toBe(true);
  });
});
