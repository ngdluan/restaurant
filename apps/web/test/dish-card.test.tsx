import { describe, expect, test } from "bun:test";
import type { Dish } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { DishCard, DishDetailInfo, hasDiscount, kcalText } from "../src/components/dish-card.tsx";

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
const card = (d: Dish) =>
  renderToStaticMarkup(<DishCard dish={d} adding={false} onAdd={() => {}} title={<span>{d.name}</span>} />);

describe("U3 C1 DishCard (AC7.1.1-AC7.1.5)", () => {
  test("AC7.1.1 a discount of 1% or more shows -N% and the struck-through original price", () => {
    const html = card(dish({ originalPrice: 40000, discountPct: 25 }));
    expect(html).toContain(">-25%<");
    expect(html).toMatch(/<s [^>]*>40,000 ₫<\/s>/);
    expect(html).toContain("30,000 ₫");
  });

  test("AC7.1.2 no label and no original price below 1%, or without an original price", () => {
    expect(card(dish({ originalPrice: 30000, discountPct: 0 }))).not.toContain("<s ");
    expect(card(dish())).not.toContain("dish-discount");
    expect(hasDiscount({ originalPrice: 40000, discountPct: 1 })).toBe(true);
    expect(hasDiscount({ originalPrice: null, discountPct: 25 })).toBe(false);
  });

  test("AC7.1.4 kcal shows when given, including 0, and not when empty", () => {
    expect(card(dish({ kcal: 450 }))).toContain("450 kcal");
    expect(card(dish({ kcal: 0 }))).toContain("0 kcal");
    expect(card(dish({ kcal: null }))).not.toContain("kcal");
    expect(kcalText(0)).toBe("0 kcal");
    expect(kcalText(null)).toBeNull();
  });

  test("AC7.1.5 Best Pick is a text badge (the Suggested for you list belongs to U7)", () => {
    expect(card(dish({ bestPick: true }))).toContain(">Best Pick<");
    expect(card(dish())).not.toContain("Best Pick");
  });

  test("AC1.4.4 a sold-out dish says Sold out in text with aria-disabled and has no Add button", () => {
    const html = card(dish({ soldOut: true }));
    expect(html).toContain(">Sold out<");
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("c1-add-d1");
    // AC3.1.3 BR18.2: the whole card is dimmed, not only the button; an on-sale card is not.
    expect(html).toMatch(/<[^>]*c1-dish-d1[^>]*>/);
    expect(html.match(/<[^>]*data-testid="c1-dish-d1"[^>]*>/)?.[0]).toContain("opacity-60");
    expect(card(dish()).match(/<[^>]*data-testid="c1-dish-d1"[^>]*>/)?.[0]).not.toContain("opacity-60");
    const open = card(dish());
    expect(open).toContain('data-testid="c1-add-d1"');
    expect(open).not.toContain('aria-disabled="true"');
  });

  test("AC7.1.5 the photo is lazy and has a fixed ratio; without one, a letter tile takes its place", () => {
    const withImage = card(dish({ imageUrl: "/uploads/dish-a.png" }));
    expect(withImage).toContain('loading="lazy"');
    expect(withImage).toContain('width="400"');
    expect(withImage).toContain('height="300"');
    expect(withImage).toContain("aspect-[4/3]");
    expect(withImage).not.toContain("dish-letter");
    const none = card(dish());
    expect(none).toContain('data-testid="dish-letter"');
    expect(none).toContain(">B<");
  });

  test("NFR6.21 a dish name with markup renders as text with no script element", () => {
    const html = card(dish({ name: "<script>alert(1)</script>", description: "<b>x</b>" }));
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  test("NFR10.3 the Add button is a 44 px control with an accessible name", () => {
    const html = card(dish());
    expect(html).toContain('aria-label="Add Beef Pho"');
    for (const button of html.match(/<button[^>]*>/g) ?? []) expect(button).toContain("min-h-11");
  });
});

describe("U3 C2 DishDetailInfo (AC8.1.4)", () => {
  const detail = (d: Dish) => renderToStaticMarkup(<DishDetailInfo dish={d} />);

  test("the ingredient names show as 'Ingredients: A, B' in the order given, and the line is absent when there are none", () => {
    expect(detail(dish({ ingredients: ["Beef", "Lime", "Basil"] }))).toContain(
      "Ingredients: Beef, Lime, Basil",
    );
    expect(detail(dish())).not.toContain("Ingredients");
  });

  test("price, discount, kcal, Best Pick and Sold out show in the detail too", () => {
    const html = detail(
      dish({ originalPrice: 40000, discountPct: 25, kcal: 0, bestPick: true, soldOut: true }),
    );
    expect(html).toContain(">-25%<");
    expect(html).toContain("0 kcal");
    expect(html).toContain(">Best Pick<");
    expect(html).toContain(">Sold out<");
  });

  test("NFR6.21 ingredient names with markup are text", () => {
    const html = detail(dish({ ingredients: ["<script>alert(1)</script>"] }));
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
