import { describe, expect, test } from "bun:test";
import { devOrigins } from "../dev.ts";

describe("devOrigins", () => {
  test("adds the vite dev origins (FR1.3)", () => {
    expect(devOrigins(["https://demo.example.com"], 5173)).toEqual([
      "https://demo.example.com",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ]);
  });

  test("does not duplicate origins already allowed", () => {
    const result = devOrigins(["http://localhost:5173", "http://localhost:5173"], 5173);
    expect(result.filter((o) => o === "http://localhost:5173")).toHaveLength(1);
    expect(result).toHaveLength(2);
  });

  test("accepts an empty list", () => {
    expect(devOrigins([], 4000)).toEqual(["http://localhost:4000", "http://127.0.0.1:4000"]);
  });
});
