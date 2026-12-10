import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { MostOrderedSchema, policyAllows, TogetherSuggestionSchema, X_ROLES } from "../src/index.ts";

describe("U7 contracts (C7)", () => {
  test("NFR12.2 MostOrdered accepts up to 5 ids and nothing else", () => {
    expect(Value.Check(MostOrderedSchema, { dishIds: [] })).toBe(true);
    expect(Value.Check(MostOrderedSchema, { dishIds: ["a", "b", "c", "d", "e"] })).toBe(true);
    expect(Value.Check(MostOrderedSchema, { dishIds: ["a", "b", "c", "d", "e", "f"] })).toBe(false);
    expect(Value.Check(MostOrderedSchema, { dishIds: [1] })).toBe(false);
    expect(Value.Check(MostOrderedSchema, {})).toBe(false);
  });

  test("NFR12.2 TogetherSuggestion accepts up to 3 ids and a known source", () => {
    expect(Value.Check(TogetherSuggestionSchema, { dishIds: ["a", "b", "c"], source: "history" })).toBe(true);
    expect(Value.Check(TogetherSuggestionSchema, { dishIds: [], source: "bestPick" })).toBe(true);
    expect(Value.Check(TogetherSuggestionSchema, { dishIds: ["a", "b", "c", "d"], source: "history" })).toBe(
      false,
    );
    expect(Value.Check(TogetherSuggestionSchema, { dishIds: [], source: "ai" })).toBe(false);
    expect(Value.Check(TogetherSuggestionSchema, { dishIds: [] })).toBe(false);
  });

  test("NFR6.38 the two routes are open to SA, M, W and the guest; Kitchen is refused", () => {
    for (const op of [
      "GET /recommendations/most-ordered",
      "GET /sessions/{sessionId}/recommendations/together",
    ] as const) {
      expect([...X_ROLES[op]]).toEqual(["SA", "M", "W", "G"]);
      expect(policyAllows("Kitchen", op)).toBe(false);
      for (const role of ["SuperAdmin", "Manager", "Waiter", "Guest"] as const)
        expect(policyAllows(role, op), role).toBe(true);
    }
  });
});
