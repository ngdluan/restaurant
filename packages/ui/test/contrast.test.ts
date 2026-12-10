import { describe, expect, test } from "bun:test";
import { contrastRatio, lowContrast, MIN_CONTRAST } from "../src/field.tsx";

describe("BR12.4 contrast ratio (WCAG)", () => {
  test("known pairs: black/white 21:1, white/white 1:1, #777777 on white about 4.48:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5); // order does not matter
  });

  test("the threshold is 4.5: #767676 passes, #777777 does not, the default brand colour passes", () => {
    expect(MIN_CONTRAST).toBe(4.5);
    expect(lowContrast("#767676")).toBe(false);
    expect(lowContrast("#777777")).toBe(true);
    expect(lowContrast("#B4532A")).toBe(false);
    expect(lowContrast("#FFFF00")).toBe(true);
  });

  test("an incomplete colour is not judged, a malformed one throws from contrastRatio", () => {
    expect(lowContrast("#12")).toBe(false);
    expect(() => contrastRatio("red", "#ffffff")).toThrow();
  });
});
