/** C1w breakpoint (BR22.2): from 768 px the menu becomes two columns. */
export const WIDE_MIN_WIDTH = 768;

/** Cards per row of the carousel: 2 from 768 px, 3 from 1024 px; 0 means "not wide" (a single scrolling list). */
export function carouselColumns(width: number): 0 | 2 | 3 {
  if (width < WIDE_MIN_WIDTH) return 0;
  return width >= 1024 ? 3 : 2;
}

/** Two rows per page: 4 cards at 2 columns, 6 at 3 columns. */
export function pageSizeFor(columns: 2 | 3): number {
  return columns * 2;
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/** Keep the page inside what still exists (the list may shrink after a realtime change). */
export function clampPage(page: number, total: number, size: number): number {
  return Math.min(Math.max(1, page), pageCount(total, size));
}

export function pageSlice<T>(items: T[], page: number, size: number): T[] {
  const p = clampPage(page, items.length, size);
  return items.slice((p - 1) * size, p * size);
}

/** A swipe counts when released at least 50 px away: negative dx (to the left) is the next page. */
export function swipeDirection(dx: number): -1 | 0 | 1 {
  if (Math.abs(dx) < 50) return 0;
  return dx < 0 ? 1 : -1;
}
