import { describe, expect, test } from "bun:test";
import type { AdminCategoryView, AdminIngredientView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BLANK_DISH,
  type DishForm,
  DishFormView,
  dishBody,
  parseWhole,
} from "../src/components/dish-form-view.tsx";

const categories: AdminCategoryView[] = [
  { categoryId: "c1", name: "Noodles", sortOrder: 1, dishCount: 2 },
  { categoryId: "c2", name: "Rice", sortOrder: 2, dishCount: 1 },
];
const ingredients: AdminIngredientView[] = [
  { ingredientId: "i1", name: "Beef", unit: "g", usedIn: 1 },
  { ingredientId: "i2", name: "Lime", unit: null, usedIn: 0 },
];
const noop = () => {};
const render = (over: Partial<Parameters<typeof DishFormView>[0]> = {}) =>
  renderToStaticMarkup(
    <DishFormView
      title="Add dish"
      form={BLANK_DISH}
      categories={categories}
      ingredients={ingredients}
      errors={{}}
      banner={null}
      busy={false}
      imageUrl={null}
      pendingImage={null}
      previewUrl={null}
      imageError={null}
      onForm={noop}
      onSubmit={noop}
      onCancel={noop}
      onPickImage={noop}
      onRemoveImage={noop}
      {...over}
    />,
  );
const filled = (over: Partial<DishForm> = {}): DishForm => ({
  ...BLANK_DISH,
  name: "Bánh Mì",
  categoryId: "c1",
  sellingPrice: "30000",
  ...over,
});

describe("U3 M5 dish form (AC1.4.2, AC1.4.3, AC7.1.1)", () => {
  test("AC1.4.2 errors show under their own field and the other fields keep what was typed", () => {
    const html = render({
      form: filled({ description: "kept text", kcal: "5" }),
      errors: {
        name: "Enter 1-80 characters",
        sellingPrice: "Selling price cannot be higher than the original price.",
        categoryId: "Choose a category",
      },
    });
    for (const id of ["m5-name", "m5-selling", "m5-category"]) {
      expect(html).toContain(`id="${id}-error"`);
      expect(html).toContain(`aria-describedby="${id}-error"`);
    }
    expect(html).toContain("Selling price cannot be higher than the original price.");
    expect(html).toContain('value="30000"');
    expect(html).toContain("kept text");
    expect(html).toContain('value="5"');
  });

  test("AC7.1.1 the discount preview uses the server's function: 40000 -> 30000 is -25%; no original means none", () => {
    expect(render({ form: filled({ originalPrice: "40000" }) })).toContain("Discount: -25%");
    expect(render({ form: filled() })).toContain("No discount");
    expect(render({ form: filled({ originalPrice: "30000" }) })).toContain("No discount");
    expect(render({ form: filled({ originalPrice: "8", sellingPrice: "5" }) })).toContain("Discount: -38%"); // 37.5 up
    expect(render({ form: filled({ originalPrice: "abc" }) })).toContain("No discount");
  });

  test("BR15.1 numbers: blank is nothing, digits and thousands separators parse, anything else is NaN", () => {
    expect(parseWhole("")).toBeNull();
    expect(parseWhole(" 30,000 ")).toBe(30000);
    expect(Number.isNaN(parseWhole("2.5"))).toBe(true);
    expect(Number.isNaN(parseWhole("-1"))).toBe(true);
    expect(Number.isNaN(parseWhole("12abc"))).toBe(true);
  });

  test("the body keeps kcal 0 (not the same as empty), and a bad number is reported without being sent", () => {
    expect(dishBody(filled({ kcal: "0" })).body.kcal).toBe(0);
    expect(dishBody(filled({ kcal: "" })).body.kcal).toBeNull();
    const bad = dishBody(filled({ sellingPrice: "", originalPrice: "x", kcal: "1.5" }));
    expect(Object.keys(bad.errors).sort()).toEqual(["kcal", "originalPrice", "sellingPrice"]);
    expect(dishBody(filled()).errors).toEqual({});
    expect(dishBody(filled({ ingredientIds: ["i1"] })).body.ingredientIds).toEqual(["i1"]);
  });

  test("the body never carries discountPct, nameKey or embedding", () => {
    const keys = Object.keys(dishBody(filled({ originalPrice: "40000" })).body);
    expect(keys).not.toContain("discountPct");
    expect(keys).not.toContain("nameKey");
    expect(keys).not.toContain("embedding");
  });

  test("categories fill the select and ingredients are checkboxes, with the chosen ones ticked", () => {
    const html = render({ form: filled({ ingredientIds: ["i2"] }) });
    expect(html).toContain('<option value="c1" selected="">Noodles</option>'); // the form's category
    expect(html).toContain('<option value="c2">Rice</option>');
    expect(html).toMatch(/data-testid="m5-ingredient-i2"/);
    const tag = (id: string) =>
      html.match(new RegExp(`<input[^>]*data-testid="m5-ingredient-${id}"[^>]*>`))?.[0] ?? "";
    expect(tag("i2")).toContain('checked=""');
    expect(tag("i1")).not.toContain('checked=""');
  });

  test("AC1.4.3 the file input accepts only JPEG, PNG and WebP; the image error shows under it with its describedby", () => {
    const html = render({ imageError: "Image must be 5 MB or smaller." });
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain('id="m5-image-error"');
    expect(html).toContain('aria-describedby="m5-image-error"');
    expect(html).toContain("Image must be 5 MB or smaller.");
  });

  test("the image block shows the preview, the pending file name and Remove only when there is something to remove", () => {
    expect(render()).not.toContain("m5-preview");
    expect(render()).not.toContain("m5-image-remove");
    const saved = render({ imageUrl: "/uploads/dish-a.png" });
    expect(saved).toContain('src="/uploads/dish-a.png"');
    expect(saved).toContain("m5-image-remove");
    const pending = render({ pendingImage: { name: "pho.png", size: 10 }, previewUrl: "blob:x" });
    expect(pending).toContain('src="blob:x"');
    expect(pending).toContain("pho.png");
  });

  test("NFR6.21 text typed into the name or description is escaped, never markup", () => {
    const html = render({
      form: filled({ name: '"><script>alert(1)</script>', description: "<img src=x>" }),
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x>");
  });

  test("NFR10.3 buttons are 44 px controls; the title and the save label follow the mode", () => {
    for (const button of render().match(/<button[^>]*>/g) ?? []) expect(button).toContain("min-h-11");
    expect(render()).toContain("Add dish");
    expect(render({ title: "Edit dish" })).toContain("Edit dish");
  });
});
