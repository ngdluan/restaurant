import { afterEach, describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  applyTheme,
  DEFAULT_SHOP,
  loadShopOnce,
  refreshShop,
  resetShopCache,
  ShopMark,
  shopInitial,
} from "../src/lib/shop.tsx";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  resetShopCache();
});

function mockShop(body: object = {}) {
  const urls: string[] = [];
  globalThis.fetch = (async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify({ ...DEFAULT_SHOP, ...body }), { status: 200 });
  }) as unknown as typeof fetch;
  return urls;
}

describe("U2 shop theme (NFR2.8, BR12.5)", () => {
  test("NFR2.8 one GET /shop per page load, however many screens read it; one more only after a save", async () => {
    const urls = mockShop({ name: "Test Restaurant" });
    await Promise.all([loadShopOnce(), loadShopOnce()]);
    await loadShopOnce();
    expect(urls).toEqual(["/api/shop"]);
    expect((await refreshShop()).name).toBe("Test Restaurant");
    expect(urls).toHaveLength(2);
  });

  test("a failed read falls back to the default shop and may be retried", async () => {
    globalThis.fetch = (async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    expect(await loadShopOnce()).toEqual(DEFAULT_SHOP);
    const urls = mockShop({ name: "Back" });
    expect((await loadShopOnce()).name).toBe("Back");
    expect(urls).toHaveLength(1);
  });

  test("the primary colour becomes the --color-primary variable on the root element", () => {
    const set: [string, string][] = [];
    applyTheme({ style: { setProperty: (n, v) => set.push([n, v]) } }, "#112233");
    expect(set).toEqual([["--color-primary", "#112233"]]);
  });

  test("no logo shows the first letter of the name; a logo shows through <img> only", () => {
    expect(shopInitial("  my cafe")).toBe("M");
    expect(shopInitial("")).toBe("?");
    const letter = renderToStaticMarkup(<ShopMark shop={DEFAULT_SHOP} />);
    expect(letter).toContain("shop-initial");
    expect(letter).toContain(">M<");
    const logo = renderToStaticMarkup(
      <ShopMark shop={{ ...DEFAULT_SHOP, logoUrl: "/uploads/logo-a.png?v=2" }} />,
    );
    expect(logo).toContain("<img");
    expect(logo).toContain('src="/uploads/logo-a.png?v=2"');
    expect(logo).not.toContain("<svg");
  });
});
