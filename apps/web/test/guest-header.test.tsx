import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GuestHeader } from "../src/components/guest-header.tsx";

describe("customer-ui-polish FR1 guest header", () => {
  test("shows the shop name with its initial mark and the table label, not 'Table Ordering'", () => {
    const html = renderToStaticMarkup(<GuestHeader tableLabel="Table 5" />);
    expect(html).not.toContain("Table Ordering");
    expect(html).toContain('data-testid="guest-shop-name"');
    expect(html).toContain('data-testid="shop-initial"');
    expect(html).toMatch(/data-testid="guest-label"[^>]*>Table 5</);
  });
});
