import { describe, expect, test } from "bun:test";
import type { AdminIngredientView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BLANK_INGREDIENT,
  IngredientsView,
  ingredientBody,
  usedInText,
} from "../src/components/ingredients-view.tsx";

const ingredient = (over: Partial<AdminIngredientView> = {}): AdminIngredientView => ({
  ingredientId: "i1",
  name: "Beef",
  unit: "g",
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
    expect(ingredientBody({ name: "Salt", unit: " " })).toEqual({ name: "Salt", unit: null });
    expect(ingredientBody({ name: "Salt", unit: "g" })).toEqual({ name: "Salt", unit: "g" });
    expect(render()).toContain("Add ingredient");
    const edit = render({ editing: "i1", form: { name: "Beef", unit: "g" } });
    expect(edit).toContain("Edit ingredient");
    expect(edit).toContain('data-testid="m6-cancel"');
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
});
