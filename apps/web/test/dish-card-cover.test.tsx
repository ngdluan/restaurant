import { describe, expect, test } from "bun:test";
import type { Dish } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CARD_IMAGE_SIZES,
  DishCard,
  DishCover,
  DishDetailInfo,
  dishGridClass,
} from "../src/components/dish-card.tsx";

const SRCSET = "/uploads/dish-a-w400.webp 400w, /uploads/dish-a-w800.webp 800w, /uploads/dish-a.webp 1200w";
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
const card = (d: Dish, mostOrdered = false) =>
  renderToStaticMarkup(
    <DishCard
      dish={d}
      adding={false}
      onAdd={() => {}}
      mostOrdered={mostOrdered}
      title={<span>{d.name}</span>}
    />,
  );

describe("dish card cover (FR3.1-FR3.6, NFR5)", () => {
  test("FR3.1 FR3.3 a dish with an image renders one lazy <img> with srcset, sizes, an empty alt and a 4:3 box", () => {
    const html = card(dish({ imageUrl: "/uploads/dish-a.webp", imageSrcSet: SRCSET }));
    const img = html.match(/<img[^>]*>/)?.[0] ?? "";
    expect(img).toContain(`srcSet="${SRCSET}"`);
    expect(img).toContain(`sizes="${CARD_IMAGE_SIZES}"`);
    expect(img).toContain('src="/uploads/dish-a.webp"');
    expect(img).toContain('loading="lazy"');
    expect(img).toContain('decoding="async"');
    expect(img).toContain('alt=""');
    expect(img).toContain("object-cover");
    expect(html).toContain("aspect-[4/3]");
    expect(html).not.toContain("dish-letter");
  });

  test("FR3.5 an older image has no srcset and no sizes; no image shows the first letter on the same 4:3 block", () => {
    const old = card(dish({ imageUrl: "/uploads/dish-a.png" }));
    const img = old.match(/<img[^>]*>/)?.[0] ?? "";
    expect(img).not.toContain("srcSet");
    expect(img).not.toContain("sizes");
    const none = card(dish());
    expect(none).not.toContain("<img");
    expect(none).toContain('data-testid="dish-letter"');
    expect(none).toContain(">B<");
    expect(none).toContain("aspect-[4/3]");
  });

  test("FR3.4 Best Pick and Most Ordered sit over the photo as text, and only when they apply", () => {
    const html = card(dish({ bestPick: true, imageUrl: "/uploads/dish-a.webp" }), true);
    const cover = html.slice(html.indexOf('data-testid="dish-cover"'), html.indexOf("</p>"));
    expect(cover).toContain(">Best Pick<");
    expect(cover).toContain(">Most Ordered<");
    expect(cover).toContain("absolute");
    expect(html).toContain('data-testid="c1-most-ordered-d1"');
    const plain = card(dish());
    expect(plain).not.toContain("Best Pick");
    expect(plain).not.toContain("Most Ordered");
  });

  test("FR3.4 NFR5 a sold-out dish shows a text label over the photo and a disabled button with no Add", () => {
    const html = card(dish({ soldOut: true, imageUrl: "/uploads/dish-a.webp" }));
    expect(html).toContain('data-testid="c1-soldout-label-d1"');
    expect(html).toContain('data-testid="c1-soldout-d1"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("c1-add-d1");
    expect(card(dish())).not.toContain("c1-soldout-label-d1");
  });

  test("FR3.1 FR3.6 the card is a vertical rounded card; the Add button is full width and 44 px high; the name stays", () => {
    const html = card(dish({ originalPrice: 40000, discountPct: 25, kcal: 450 }));
    expect(html.match(/<[^>]*data-testid="c1-dish-d1"[^>]*>/)?.[0]).toContain("flex-col");
    const add = html.match(/<button[^>]*c1-add-d1[^>]*>/)?.[0] ?? "";
    expect(add).toContain("w-full");
    expect(add).toContain("min-h-11");
    expect(html).toContain(">Beef Pho<");
    expect(html).toContain(">-25%<");
    expect(html).toContain("450 kcal");
    expect(html).toContain("line-clamp-2");
  });

  test("FR3.2 the list is a 2-column grid on a phone (0 carousel columns) and in the 2-column carousel, 3 in the wide one", () => {
    expect(dishGridClass(0)).toContain("grid-cols-2");
    expect(dishGridClass(2)).toContain("grid-cols-2");
    expect(dishGridClass(3)).toContain("grid-cols-3");
    expect(dishGridClass(0)).not.toContain("flex-col");
  });

  test("FR4.1 the detail page shows a large cover; DishCover alone gives an empty alt and the given sizes", () => {
    const detail = renderToStaticMarkup(
      <DishDetailInfo dish={dish({ imageUrl: "/uploads/dish-a.webp", imageSrcSet: SRCSET })} />,
    );
    expect(detail).toContain(`srcSet="${SRCSET}"`);
    expect(detail).toContain("100vw");
    const alone = renderToStaticMarkup(
      <DishCover dish={dish({ imageUrl: "/uploads/dish-a.webp", imageSrcSet: SRCSET })} sizes="300px" />,
    );
    expect(alone).toContain('sizes="300px"');
    expect(alone).toContain('alt=""');
  });
});
