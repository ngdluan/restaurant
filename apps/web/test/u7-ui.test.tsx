import { afterEach, describe, expect, test } from "bun:test";
import type { Cart, Dish, Menu } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { CartView } from "../src/components/cart-view.tsx";
import { DishCard } from "../src/components/dish-card.tsx";
import { SuggestedStrip, TogetherBlock, togetherTitle } from "../src/components/suggestions.tsx";
import {
  acceptMostOrdered,
  acceptTogether,
  dishesFor,
  fetchSafely,
  reloadKey,
  SUGGESTED_LIMIT,
  suggestedForYou,
} from "../src/lib/recommendations.ts";

const noop = () => {};
const dish = (over: Partial<Dish> = {}): Dish => ({
  dishId: "d1",
  categoryId: "c1",
  name: "Beef Pho",
  description: "Slow-cooked broth",
  sellingPrice: 30000,
  originalPrice: null,
  discountPct: 0,
  kcal: null,
  bestPick: false,
  soldOut: false,
  imageUrl: null,
  imageSrcSet: null,
  ingredients: [],
  ...over,
});
const menuOf = (dishes: Dish[]): Menu => ({ categories: [], dishes });
const many = (n: number) => Array.from({ length: n }, (_, i) => dish({ dishId: `m${i}`, name: `Dish ${i}` }));

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const stubFetch = (impl: () => Promise<Response>) => {
  globalThis.fetch = impl as unknown as typeof fetch;
};

describe("U7 suggestedForYou (BR29.1)", () => {
  test("Best Pick first (by name), then Most Ordered in rank order, each dish once", () => {
    const menu = menuOf([
      dish({ dishId: "a", name: "Zeta", bestPick: true }),
      dish({ dishId: "b", name: "Alpha", bestPick: true }),
      dish({ dishId: "c", name: "Cold tea" }),
      dish({ dishId: "d", name: "Dumpling" }),
    ]);
    expect(suggestedForYou(menu, ["d", "a", "c"]).map((x) => x.dishId)).toEqual(["b", "a", "d", "c"]);
  });

  test("a Sold out dish is left out, an unknown id is ignored, at most 6 are kept, and no menu gives none", () => {
    const menu = menuOf([...many(10), dish({ dishId: "gone", name: "Out", bestPick: true, soldOut: true })]);
    const out = suggestedForYou(menu, ["nope", ...many(10).map((d) => d.dishId)]);
    expect(out).toHaveLength(SUGGESTED_LIMIT);
    expect(out.some((d) => d.dishId === "gone")).toBe(false);
    expect(out.some((d) => d.dishId === "nope")).toBe(false);
    expect(suggestedForYou(null, ["m0"])).toEqual([]);
    expect(suggestedForYou(menuOf([]), [])).toEqual([]);
  });
});

describe("U7 C1 labels and the Suggested row (AC7.2.1, AC7.2.2, NFR10.6)", () => {
  const card = (props: { mostOrdered?: boolean; bestPick?: boolean }) =>
    renderToStaticMarkup(
      <DishCard
        dish={dish({ bestPick: props.bestPick ?? false })}
        adding={false}
        onAdd={noop}
        title={<span>Beef Pho</span>}
        {...(props.mostOrdered === undefined ? {} : { mostOrdered: props.mostOrdered })}
      />,
    );

  test("Most Ordered is a text label next to Best Pick, and absent otherwise", () => {
    expect(card({ mostOrdered: true, bestPick: true })).toMatch(/>Best Pick<.*>Most Ordered</);
    expect(card({ mostOrdered: true })).toContain(">Most Ordered<");
    expect(card({})).not.toContain("Most Ordered");
  });

  test("the row is drawn with an Add button per dish, a label for assistive tech, and the name escaped", () => {
    const html = renderToStaticMarkup(
      <SuggestedStrip dishes={[dish({ dishId: "x", name: "<b>Pho</b>" })]} addingId={null} onAdd={noop} />,
    );
    expect(html).toContain('aria-label="Suggested for you"');
    expect(html).toContain("&lt;b&gt;Pho&lt;/b&gt;");
    expect(html).not.toContain("<b>Pho</b>");
    expect(html).toContain('data-testid="c1-suggested-add-x"');
    expect(html).toContain("30,000 ₫");
  });

  test("nothing is drawn for an empty list, and a dish being added is disabled", () => {
    expect(renderToStaticMarkup(<SuggestedStrip dishes={[]} addingId={null} onAdd={noop} />)).toBe("");
    const html = renderToStaticMarkup(<SuggestedStrip dishes={many(1)} addingId="m0" onAdd={noop} />);
    expect(html).toMatch(
      /data-testid="c1-suggested-add-m0"[^>]*disabled|disabled=""[^>]*data-testid="c1-suggested-add-m0"/,
    );
  });
});

describe("U7 C3 block (AC7.2.3, AC7.2.4)", () => {
  test("the heading follows the source", () => {
    expect(togetherTitle("history")).toBe("Often ordered together");
    expect(togetherTitle("bestPick")).toBe("Suggested for you");
    expect(
      renderToStaticMarkup(<TogetherBlock source="history" dishes={many(2)} addingId={null} onAdd={noop} />),
    ).toContain("Often ordered together");
    expect(
      renderToStaticMarkup(<TogetherBlock source="bestPick" dishes={many(2)} addingId={null} onAdd={noop} />),
    ).toContain(">Suggested for you<");
  });

  test("no block without dishes; ids the menu does not know or that are Sold out are dropped", () => {
    expect(
      renderToStaticMarkup(<TogetherBlock source="history" dishes={[]} addingId={null} onAdd={noop} />),
    ).toBe("");
    const dishes = [dish({ dishId: "a" }), dish({ dishId: "b", soldOut: true })];
    expect(dishesFor(dishes, ["b", "zzz", "a"]).map((d) => d.dishId)).toEqual(["a"]);
    expect(dishesFor(undefined, ["a"])).toEqual([]);
  });

  test("CartView draws the suggestions above the total only when the cart has lines", () => {
    const cart = (lines: Cart["lines"]): Cart => ({ sessionId: "s1", version: 1, lines });
    const line = {
      cartLineId: "l1",
      dishId: "d1",
      dishName: "Pho",
      unitPrice: 30000,
      quantity: 1,
      note: "",
      addedBy: { kind: "device" as const, label: "Guest 1" },
    };
    const view = (c: Cart) =>
      renderToStaticMarkup(
        <CartView
          cart={c}
          myLabel="Guest 1"
          unavailable={new Set()}
          lineNotice={{}}
          flashed={new Set()}
          error={null}
          warning={null}
          sending={false}
          confirming={null}
          removing={null}
          onMinus={noop}
          onPlus={noop}
          onNote={noop}
          onRemove={noop}
          onRemoveUnavailable={noop}
          onAskSend={noop}
          onConfirmSend={noop}
          onCloseConfirm={noop}
          onConfirmRemove={noop}
          onCloseRemove={noop}
          suggestions={<p>SUGGESTIONS</p>}
        />,
      );
    const withLines = view(cart([line]));
    expect(withLines.indexOf("SUGGESTIONS")).toBeGreaterThan(0);
    expect(withLines.indexOf("SUGGESTIONS")).toBeLessThan(withLines.indexOf('data-testid="c3-total"'));
    expect(view(cart([]))).not.toContain("SUGGESTIONS");
  });
});

describe("U7 failures never show (BR29.3, NFR2.32, NFR2.33)", () => {
  test("a network error, a 500 and a body of the wrong shape all read as null (no suggestions)", async () => {
    stubFetch(() => Promise.reject(new Error("offline")));
    expect(await fetchSafely("/recommendations/most-ordered", acceptMostOrdered)).toBeNull();
    stubFetch(() => Promise.resolve(Response.json({ code: "INTERNAL", message: "x" }, { status: 500 })));
    expect(await fetchSafely("/recommendations/most-ordered", acceptMostOrdered)).toBeNull();
    stubFetch(() => Promise.resolve(Response.json({ dishIds: "not-a-list" })));
    expect(await fetchSafely("/recommendations/most-ordered", acceptMostOrdered)).toBeNull();
    stubFetch(() => Promise.resolve(Response.json({ dishIds: [1, 2], source: "history" })));
    expect(await fetchSafely("/x", acceptTogether)).toBeNull();
  });

  test("a good answer is passed on; an unknown source reads as bestPick", async () => {
    stubFetch(() => Promise.resolve(Response.json({ dishIds: ["a", "b"] })));
    expect(await fetchSafely("/recommendations/most-ordered", acceptMostOrdered)).toEqual(["a", "b"]);
    stubFetch(() => Promise.resolve(Response.json({ dishIds: ["a"], source: "history" })));
    expect(await fetchSafely("/x", acceptTogether)).toEqual({ dishIds: ["a"], source: "history" });
    expect(acceptTogether({ dishIds: ["a"], source: "weird" })).toEqual({
      dishIds: ["a"],
      source: "bestPick",
    });
  });

  test("Most Ordered is read again only after a later snapshot, not after the first one", () => {
    expect(reloadKey(0)).toBe(1);
    expect(reloadKey(1)).toBe(1);
    expect(reloadKey(2)).toBe(2);
  });
});
