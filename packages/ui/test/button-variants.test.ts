import { describe, expect, test } from "bun:test";
import { buttonVariants } from "../src/components.tsx";

describe("buttonVariants (FR1.4)", () => {
  test("sm keeps the 44 px touch target and icon-xs is the small clear button", () => {
    expect(buttonVariants({ size: "sm" })).toContain("min-h-11");
    expect(buttonVariants({ size: "icon-xs" })).toContain("w-6");
    expect(buttonVariants({ size: "icon" })).toContain("w-11");
  });
});
