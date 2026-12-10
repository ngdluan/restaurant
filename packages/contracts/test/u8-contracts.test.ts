import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  AiFillBodySchema,
  AiFillResultSchema,
  AssistantAnswerSchema,
  AssistantAskBodySchema,
  ERROR_MESSAGE,
  ERROR_STATUS,
  policyAllows,
  X_ROLES,
} from "../src/index.ts";

describe("U8 contracts (C8)", () => {
  test("NFR6.42 the ask body takes a string of at most 500 characters", () => {
    expect(Value.Check(AssistantAskBodySchema, { question: "Something light for 2?" })).toBe(true);
    expect(Value.Check(AssistantAskBodySchema, { question: "x".repeat(500) })).toBe(true);
    expect(Value.Check(AssistantAskBodySchema, { question: "x".repeat(501) })).toBe(false);
    expect(Value.Check(AssistantAskBodySchema, { question: 7 })).toBe(false);
    expect(Value.Check(AssistantAskBodySchema, {})).toBe(false);
  });

  test("NFR6.47 the answer allows text only, or text with up to 5 suggestions of quantity 1-10", () => {
    const s = { dishId: "d1", quantity: 2, reason: "Light" };
    expect(Value.Check(AssistantAnswerSchema, { text: "Hi" })).toBe(true);
    expect(Value.Check(AssistantAnswerSchema, { text: "Hi", suggestions: [s] })).toBe(true);
    expect(Value.Check(AssistantAnswerSchema, { text: "Hi", suggestions: Array(6).fill(s) })).toBe(false);
    expect(Value.Check(AssistantAnswerSchema, { text: "Hi", suggestions: [{ ...s, quantity: 11 }] })).toBe(
      false,
    );
    expect(Value.Check(AssistantAnswerSchema, { text: "Hi", suggestions: [{ ...s, quantity: 0 }] })).toBe(
      false,
    );
    expect(Value.Check(AssistantAnswerSchema, { text: "x".repeat(1001) })).toBe(false);
  });

  test("the ai-fill body is a name of at most 80 characters and the result never carries a price", () => {
    expect(Value.Check(AiFillBodySchema, { name: "Pho" })).toBe(true);
    expect(Value.Check(AiFillBodySchema, { name: "x".repeat(81) })).toBe(false);
    const ok = {
      description: "Noodle soup",
      ingredientIds: ["i1"],
      categoryId: null,
      kcal: 450,
      newIngredientNames: ["Star anise"],
      aiSuggested: true,
    };
    expect(Value.Check(AiFillResultSchema, ok)).toBe(true);
    expect(Value.Check(AiFillResultSchema, { ...ok, kcal: 5001 })).toBe(false);
    expect(Value.Check(AiFillResultSchema, { ...ok, aiSuggested: false })).toBe(false);
    expect("sellingPrice" in AiFillResultSchema.properties).toBe(false);
  });

  test("the roles: only the guest asks; only SuperAdmin and Manager fill a dish", () => {
    expect([...X_ROLES["POST /sessions/{sessionId}/assistant"]]).toEqual(["G"]);
    expect(policyAllows("Guest", "POST /sessions/{sessionId}/assistant")).toBe(true);
    expect(policyAllows("Waiter", "POST /sessions/{sessionId}/assistant")).toBe(false);
    expect(policyAllows("Manager", "POST /admin/dishes/ai-fill")).toBe(true);
    expect(policyAllows("Waiter", "POST /admin/dishes/ai-fill")).toBe(false);
    expect(policyAllows("Guest", "POST /admin/dishes/ai-fill")).toBe(false);
  });

  test("the standard messages and statuses already exist for the two AI errors", () => {
    expect(ERROR_STATUS.RATE_LIMITED).toBe(429);
    expect(ERROR_MESSAGE.RATE_LIMITED).toBe("Please try again in a few minutes");
    expect(ERROR_STATUS.ASSISTANT_UNAVAILABLE).toBe(502);
    expect(ERROR_MESSAGE.ASSISTANT_UNAVAILABLE).toContain("You can still order from the menu");
  });
});
