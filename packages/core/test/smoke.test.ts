import { describe, expect, test } from "bun:test";

describe("U1 smoke", () => {
  test("test runner and preload are wired", () => {
    expect(process.env.SEED_STAFF_PASSWORD).toBe("test-only-password");
    expect(1 + 1).toBe(2);
  });
});
