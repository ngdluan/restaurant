import { describe, expect, test } from "bun:test";
import { discountPct } from "../src/index.ts";

// [originalPrice, sellingPrice, expected percent] (BR15.3: nearest whole percent, halves round up, no 90% cap)
const TABLE: [number | null | undefined, number, number][] = [
  [100000, 85000, 15], // AC7.1.1
  [99999, 84999, 15], // AC7.1.2: 15.0002 rounds to the nearest, not down
  [100, 99, 1],
  [200, 199, 1], // exactly 0.5% rounds UP
  [1000, 996, 0], // 0.4% rounds down: no label
  [1000, 995, 1], // exactly 0.5%
  [3, 2, 33], // 33.33
  [3, 1, 67], // 66.67
  [100, 10, 90],
  [100, 5, 95], // above 90: allowed (Q6)
  [1000, 5, 100], // 99.5% rounds to 100 although the price is not 0
  [1000, 0, 100],
  [1000, 1000, 0],
  [1000, 1500, 0], // selling above original: the server rejects it, the function never goes negative
  [0, 500, 0], // original price 0
  [null, 500, 0], // no original price
  [undefined, 500, 0],
];

describe("U3 discountPct (BR15.3)", () => {
  for (const [original, selling, expected] of TABLE) {
    test(`discountPct(${original}, ${selling}) = ${expected}`, () => {
      expect(discountPct(original, selling)).toBe(expected);
    });
  }

  test("the result is always an integer between 0 and 100", () => {
    for (let original = 1; original <= 60; original++) {
      for (let selling = 0; selling <= original + 3; selling++) {
        const pct = discountPct(original, selling);
        expect(Number.isInteger(pct)).toBe(true);
        expect(pct).toBeGreaterThanOrEqual(0);
        expect(pct).toBeLessThanOrEqual(100);
      }
    }
  });

  test("the integer formula agrees with floating-point rounding away from exact halves", () => {
    for (const [original, selling] of [
      [12345, 10000],
      [99000, 49500],
      [45000, 39999],
      [87500, 1],
    ] as const) {
      const exact = ((original - selling) * 100) / original;
      expect(discountPct(original, selling)).toBe(Math.round(exact));
    }
  });
});
