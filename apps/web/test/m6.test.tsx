import { describe, expect, test } from "bun:test";
import type { AdminIngredientView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BLANK_INGREDIENT,
  IngredientsView,
  ingredientBody,
  usedInText,
} from "../src/components/ingredients-view.tsx";
import { draftFromSingle } from "../src/lib/image-draft.ts";

const ingredient = (over: Partial<AdminIngredientView> = {}): AdminIngredientView => ({
  ingredientId: "i1",
  name: "Beef",
  unit: "g",
  stockQty: 0,
  imageUrl: null,
  imageSrcSet: null,
  usedIn: 2,
  ...over,
});
const noop = () => {};
const render = (over: Partial<Parameters<typeof IngredientsView>[0]> = {}) =>
  renderToStaticMarkup(
    <IngredientsView
      ingredients={[ingredient()]}
      form={BLANK_INGREDIENT}
      editing={null}
      errors={{}}
      banner={null}
      notice={null}
      busy={false}
      image={draftFromSingle(null)}
      formOpen
      onAdd={noop}
      onImage={noop}
      onForm={noop}
      onSubmit={noop}
      onEdit={noop}
      onCancel={noop}
      onDelete={noop}
      {...over}
    />,
  );

describe("U3 M6 ingredients (AC8.1.1-AC8.1.3)", () => {
  test("AC8.1.2 each row says how many dishes use it, singular for one", () => {
    expect(render()).toContain("Used in 2 dishes");
    expect(render({ ingredients: [ingredient({ usedIn: 1 })] })).toContain("Used in 1 dish<");
    expect(usedInText(0)).toBe("Used in 0 dishes");
  });

  test("FR3.1 edit / delete are icon buttons with aria-label and title, keeping data-testid", () => {
    const html = render();
    for (const id of ["m6-edit-i1", "m6-delete-i1"]) {
      const tag = html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
      expect(tag, id).toContain("aria-label=");
      expect(tag, id).toContain("title=");
    }
    expect(html).not.toContain(">Edit<");
    expect(html).not.toContain(">Delete<");
  });

  test("AC8.1.3 the refused delete shows the server's text in an alert banner", () => {
    const html = render({ banner: "Used in 2 dishes" });
    expect(html).toContain('role="alert"');
    expect(html.match(/Used in 2 dishes/g)?.length).toBeGreaterThanOrEqual(2); // row and banner
  });

  test("AC8.1.1 a taken name shows under the name field with aria-describedby", () => {
    const html = render({ errors: { name: "This ingredient name is taken." } });
    expect(html).toContain('id="m6-name-error"');
    expect(html).toContain('aria-describedby="m6-name-error"');
    expect(html).toContain("This ingredient name is taken.");
  });

  test("an empty unit becomes none; editing switches the form and offers Cancel", () => {
    expect(ingredientBody({ name: "Salt", unit: " ", stockQty: "" }).body).toEqual({
      name: "Salt",
      unit: null,
      stockQty: 0,
    });
    expect(ingredientBody({ name: "Salt", unit: "g", stockQty: "2,5" }).body).toEqual({
      name: "Salt",
      unit: "g",
      stockQty: 2.5,
    });
    expect(ingredientBody({ name: "Salt", unit: "g", stockQty: "-1" }).errors).toEqual({
      stockQty: "Enter a number of 0 or more",
    });
    expect(render()).toContain("Add ingredient");
    const edit = render({ editing: "i1", form: { name: "Beef", unit: "g", stockQty: "3" } });
    expect(edit).toContain("Edit ingredient");
    expect(edit).toContain('data-testid="m6-cancel"');
  });

  test("the form is not shown until Add ingredient or an edit icon opens it; Cancel is offered when it is open", () => {
    const closed = render({ formOpen: false });
    expect(closed).not.toContain('data-testid="m6-form"');
    expect(closed).toContain('data-testid="m6-add"');
    expect(closed).toContain('data-testid="m6-edit-i1"');
    const create = render();
    expect(create).toContain('data-testid="m6-form"');
    expect(create).not.toContain('data-testid="m6-add"');
    expect(create).toContain('data-testid="m6-cancel"');
  });

  test("FR2.3 FR2.6 FR3.1 search then Add share one toolbar row; no separate Add row; shell is max-w-6xl", () => {
    const html = render({ formOpen: false });
    const row = html.slice(html.indexOf('data-slot="toolbar"'));
    expect(row.indexOf('aria-label="Search ingredients"')).toBeLessThan(row.indexOf('data-testid="m6-add"'));
    // the Add button is not alone in its own wrapper any more
    expect(html).not.toMatch(/<div class="flex items-center gap-3"><button[^>]*m6-add/);
    expect(html).toContain("max-w-6xl");
    expect(html).not.toContain("max-w-4xl");
  });

  test("edge: an empty list still offers Add in the toolbar", () => {
    const html = render({ ingredients: [], formOpen: false });
    expect(html).toContain("No ingredients yet.");
    expect(html).toContain('data-testid="m6-add"');
  });

  test("NFR6.21 an ingredient name with markup is shown as text", () => {
    const html = render({
      ingredients: [ingredient({ name: "<script>alert(1)</script>", unit: "<i>g</i>" })],
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<i>g</i>");
    expect(html).toContain("&lt;script&gt;");
  });

  test("NFR10.3 every button is a 44 px control", () => {
    for (const button of render().match(/<button[^>]*>/g) ?? []) expect(button).toContain("min-h-11");
  });

  test("FR2.3 the list is a sortable table with a name search", () => {
    const html = render();
    expect(html).toMatch(/<table[^>]*data-testid="m6-ingredients"/);
    expect(html).toContain('data-testid="m6-ingredient-i1"');
    expect(html).toContain('aria-label="Search ingredients"');
    expect(html.match(/aria-sort=/g)).toHaveLength(4); // Name, Stock, Unit, Used in
  });

  test("FR2.3 FR1.2 a long list is paged", () => {
    const many = Array.from({ length: 11 }, (_, i) =>
      ingredient({ ingredientId: `i${i}`, name: `Item ${i}` }),
    );
    const html = render({ ingredients: many });
    expect(html).toContain("Showing 1-10 of 11");
    expect(html).not.toContain('data-testid="m6-ingredient-i10"');
  });
});
