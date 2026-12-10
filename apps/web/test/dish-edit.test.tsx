import { describe, expect, test } from "bun:test";
import type { AdminIngredientView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { DishCarousel } from "../src/components/dish-carousel.tsx";
import { BLANK_DISH, DishFormView } from "../src/components/dish-form-view.tsx";
import { IngredientGrid } from "../src/components/ingredient-grid.tsx";
import { draftFromDish } from "../src/lib/image-draft.ts";

const ing = (over: Partial<AdminIngredientView> = {}): AdminIngredientView => ({
  ingredientId: "i1",
  name: "Beef",
  unit: "g",
  stockQty: 0,
  imageUrl: null,
  imageSrcSet: null,
  usedIn: 0,
  ...over,
});
const imgs = (n: number) =>
  draftFromDish(
    Array.from({ length: n }, (_, i) => ({
      imageId: `s${i}`,
      imageUrl: `/u/${i}.webp`,
      imageSrcSet: `/u/${i}-400.webp 400w`,
    })),
  );
const noop = () => {};

describe("FR1/FR2 dish edit page layout", () => {
  const view = (n = 2) =>
    renderToStaticMarkup(
      <DishFormView
        title="Edit dish"
        form={{ ...BLANK_DISH, name: "Beef Pho" }}
        categories={[]}
        ingredients={[ing(), ing({ ingredientId: "i2", name: "Lime", unit: null })]}
        errors={{}}
        banner={null}
        busy={false}
        images={imgs(n)}
        progress={null}
        imageError={null}
        onForm={noop}
        onImages={noop}
        onSubmit={noop}
        onCancel={noop}
      />,
    );

  test("FR1.1 the top has the carousel and the basic info, and the ingredient grid is below them", () => {
    const html = view();
    const carousel = html.indexOf('data-testid="dish-carousel"');
    const name = html.indexOf('data-testid="m5-name"');
    const grid = html.indexOf('data-testid="ingredient-grid"');
    expect(carousel).toBeGreaterThan(-1);
    expect(name).toBeGreaterThan(carousel);
    expect(grid).toBeGreaterThan(name);
  });

  test("FR1.2 the page is wide (max-w-6xl) and the form still has Save and Cancel", () => {
    const html = view();
    expect(html).toContain("max-w-6xl");
    expect(html).toContain('data-testid="m5-save"');
    expect(html).toContain('data-testid="m5-cancel"');
  });
});

describe("FR2 carousel", () => {
  const render = (n: number) =>
    renderToStaticMarkup(<DishCarousel draft={imgs(n)} dishName="Beef Pho" onOpenDrawer={noop} />);

  test("FR2.1 an Upload image tile comes first, then one slide per image with srcset; the first is the cover", () => {
    const html = render(3);
    expect(html.indexOf("dish-upload-tile")).toBeLessThan(html.indexOf("dish-slide-0"));
    for (const i of [0, 1, 2]) expect(html).toContain(`data-testid="dish-slide-${i}"`);
    expect(html).toContain('srcSet="/u/0-400.webp 400w"');
    expect(html.match(/Cover/g)?.length).toBeGreaterThanOrEqual(1);
    expect(html).toContain("(3/8)");
  });

  test("FR2.3 at 8 images the tile is gone but Manage images stays", () => {
    const html = render(8);
    expect(html).not.toContain("dish-upload-tile");
    expect(html).toContain('data-testid="dish-images-manage"');
  });

  test("FR2.2 the carousel has arrows and a dot per slide with accessible names", () => {
    const html = render(2);
    expect(html).toContain('aria-label="Previous image"');
    expect(html).toContain('aria-label="Next image"');
    expect(html).toContain('aria-label="Go to slide 3"'); // tile + 2 images
    expect(html).toContain('aria-roledescription="carousel"');
  });
});

describe("FR4 ingredient grid", () => {
  const grid = (over: Partial<Parameters<typeof IngredientGrid>[0]> = {}) =>
    renderToStaticMarkup(
      <IngredientGrid
        ingredients={[
          ing({ imageUrl: "/u/beef.webp" }),
          ing({ ingredientId: "i2", name: "Lime", unit: null }),
        ]}
        selected={[]}
        quantities={{}}
        errors={{}}
        onToggle={noop}
        onQuantity={noop}
        {...over}
      />,
    );

  test("FR4.1 each ingredient is a card: its image fills the card; without one a letter placeholder shows", () => {
    const html = grid();
    expect(html).toContain('src="/u/beef.webp"');
    expect(html).toContain("object-cover");
    expect(html).toContain(">L<"); // Lime, no image
    expect(html).toContain("Beef");
  });

  test("FR4.2 only chosen cards show a quantity field with the ingredient's unit", () => {
    const html = grid({ selected: ["i1"], quantities: { i1: "150" } });
    expect(html).toContain('data-testid="ingredient-qty-i1"');
    expect(html).toContain('aria-label="Quantity of Beef in g"');
    expect(html).toContain(">g<");
    expect(html).not.toContain("ingredient-qty-i2");
  });

  test("FR4.3 a bad quantity is announced under its card and linked with aria-describedby", () => {
    const html = grid({
      selected: ["i1"],
      quantities: { i1: "0" },
      errors: { i1: "Enter a quantity greater than 0" },
    });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="ingredient-qty-i1-error"');
    expect(html).toContain('id="ingredient-qty-i1-error"');
  });

  test("no ingredients: a hint instead of an empty grid", () => {
    expect(grid({ ingredients: [] })).toContain("No ingredients yet");
  });
});
