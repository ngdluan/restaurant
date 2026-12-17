import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { GuestHeader, GuestHeaderMenu } from "../src/components/guest-header.tsx";
import { Popover } from "../src/components/popover.tsx";

describe("customer-ui-polish FR1 guest header", () => {
  test("shows the shop name with its initial mark and the table label, not 'Table Ordering'", () => {
    const html = renderToStaticMarkup(<GuestHeader tableLabel="Table 5" />);
    expect(html).not.toContain("Table Ordering");
    expect(html).toContain('data-testid="guest-shop-name"');
    expect(html).toContain('data-testid="shop-initial"');
    expect(html).toMatch(/data-testid="guest-label"[^>]*>Table 5</);
  });
});

describe("guest-table-menu", () => {
  test("A (NFR2): without sessionId the label stays a plain span with no button", () => {
    const html = renderToStaticMarkup(<GuestHeader tableLabel="Table 5" />);
    expect(html).toMatch(/<span[^>]*data-testid="guest-label"/);
    expect(html).not.toContain("<button");
  });

  test("B (FR1.1, FR1.3): with sessionId the label is a button with a caret; the menu starts closed", () => {
    const html = renderToStaticMarkup(<GuestHeader tableLabel="Table 5" sessionId="s1" />);
    expect(html).toMatch(/<button[^>]*data-testid="guest-label"/);
    expect(html).toContain("aria-haspopup");
    expect(html).toContain("▾");
    expect(html).not.toContain("guest-menu-share");
  });

  test("C (FR1.2, FR1.3, FR2.1): the open menu holds exactly one item, 'Share this session'", () => {
    const html = renderToStaticMarkup(
      <Popover open onOpenChange={() => {}}>
        <GuestHeaderMenu onShare={() => {}} />
      </Popover>,
    );
    expect(html.match(/role="menuitem"/g)?.length).toBe(1);
    expect(html).toMatch(/data-testid="guest-menu-share"[^>]*>Share this session</);
  });

  test("D (FR3.1): the /c7 route file and its route tree entries are gone", () => {
    const src = join(import.meta.dir, "../src");
    expect(existsSync(join(src, "routes/_guest.c7.tsx"))).toBe(false);
    expect(readFileSync(join(src, "routeTree.gen.ts"), "utf8")).not.toContain("/_guest/c7");
  });
});
