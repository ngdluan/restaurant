/**
 * One formula for the server (every save of a dish) and for the M5 DiscountPreview (BR15.3, Q5):
 * the discount in percent, an integer, rounded to the nearest whole percent with halves rounding UP.
 *
 * `floor((200 * d + o) / (2 * o))` with `d = originalPrice - sellingPrice` and `o = originalPrice` is exactly
 * `floor(100 * d / o + 0.5)` in integer arithmetic, so no floating-point rounding error can creep in.
 *
 * - No original price (null, undefined) or 0: 0 (the dish is sold at full price).
 * - Selling price above the original price: 0 (the server rejects that input before it gets here; the preview
 *   simply shows nothing).
 * - There is deliberately no 90% cap (Q6); the maximum is 100, when the selling price is 0.
 */
export function discountPct(
  originalPrice: number | null | undefined,
  sellingPrice: number | null | undefined,
): number {
  if (originalPrice === null || originalPrice === undefined || originalPrice <= 0) return 0;
  const selling = sellingPrice ?? 0;
  const difference = originalPrice - selling;
  if (difference <= 0) return 0;
  return Math.min(100, Math.floor((200 * difference + originalPrice) / (2 * originalPrice)));
}
