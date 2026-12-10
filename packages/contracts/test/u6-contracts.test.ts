import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  CHECKOUT_CHOICES,
  CheckoutBodySchema,
  CheckoutPreviewSchema,
  ERROR_MESSAGE,
  ERROR_STATUS,
  policyAllows,
} from "../src/index.ts";

const ok = (body: unknown) => Value.Check(CheckoutBodySchema, body);

describe("U6 contracts", () => {
  test("NFR6.53 CheckoutBody keeps the U1 shape valid and accepts expectedTotal and decisions", () => {
    expect(ok({ fingerprint: "abc" })).toBe(true);
    expect(ok({ fingerprint: "abc", expectedTotal: 0 })).toBe(true);
    expect(
      ok({
        fingerprint: "abc",
        expectedTotal: 275000,
        decisions: [
          { orderItemId: "i1", choice: "takeAway" },
          { orderItemId: "i2", choice: "cancel" },
          { orderItemId: "i3", choice: "wait" },
        ],
      }),
    ).toBe(true);
    expect([...CHECKOUT_CHOICES]).toEqual(["takeAway", "cancel", "wait"]);
  });

  test("NFR6.53 CheckoutBody rejects a bad fingerprint, a lost choice and unknown keys", () => {
    expect(ok({})).toBe(false);
    expect(ok({ fingerprint: "" })).toBe(false);
    expect(ok({ fingerprint: "x".repeat(129) })).toBe(false);
    expect(ok({ fingerprint: "a", decisions: [{ orderItemId: "i1", choice: "keep" }] })).toBe(false);
    expect(ok({ fingerprint: "a", decisions: [{ orderItemId: "i1" }] })).toBe(false);
    expect(ok({ fingerprint: "a", decisions: [{ orderItemId: "i1", choice: "cancel", price: 1 }] })).toBe(
      false,
    );
    expect(ok({ fingerprint: "a", expectedTotal: -1 })).toBe(false);
    expect(ok({ fingerprint: "a", expectedTotal: 1.5 })).toBe(false);
  });

  test("NFR6.52 a client cannot set total, checkedOutBy or paymentMethod", () => {
    for (const key of ["total", "checkedOutBy", "paymentMethod", "checkoutId"])
      expect(ok({ fingerprint: "a", [key]: 1 }), key).toBe(false);
  });

  test("NFR6.53 decisions are capped at 200 items", () => {
    const make = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ orderItemId: `i${i}`, choice: "cancel" as const }));
    expect(ok({ fingerprint: "a", decisions: make(200) })).toBe(true);
    expect(ok({ fingerprint: "a", decisions: make(201) })).toBe(false);
  });

  test("BR38.1, BR40.4 the preview lists unservedItemIds and CHECKOUT_WAIT has the contract sentence", () => {
    expect(CheckoutPreviewSchema.required).toContain("unservedItemIds");
    expect(ERROR_MESSAGE.CHECKOUT_WAIT).toBe("Checkout cancelled. Some items are set to Wait.");
    expect(ERROR_STATUS.CHECKOUT_WAIT).toBe(422);
    expect(ERROR_STATUS.CHECKOUT_FAILED).toBe(500);
    expect(policyAllows("Waiter", "POST /sessions/{sessionId}/checkout")).toBe(false);
    expect(policyAllows("Manager", "POST /sessions/{sessionId}/checkout")).toBe(true);
  });
});
