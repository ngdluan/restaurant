import { describe, expect, test } from "bun:test";
import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { deleteDishMessage, dishCountText, MenuAdminView } from "../src/components/menu-admin-view.tsx";
import { draftFromSingle } from "../src/lib/image-draft.ts";

const category = (over: Partial<AdminCategoryView> = {}): AdminCategoryView => ({
  categoryId: "c1",
  name: "Noodles",
  description: "",
  imageUrl: null,
  imageSrcSet: null,
  sortOrder: 1,
  dishCount: 2,
  ...over,
});
const dish = (over: Partial<AdminDishView> = {}): AdminDishView => ({
  dishId: "d1",
  categoryId: "c1",
  name: "Beef Pho",
  description: "",
  sellingPrice: 65000,
  originalPrice: null,
  discountPct: 0,
  kcal: null,
  bestPick: false,
  imageUrl: null,
  imageSrcSet: null,
  hidden: false,
  soldOut: false,
  archived: false,
  everOrdered: false,
  ingredientIds: [],
  images: [],
  ingredients: [],
  ...over,
});
const noop = () => {};
const render = (over: Partial<Parameters<typeof MenuAdminView>[0]> = {}) =>
  renderToStaticMarkup(
    <MenuAdminView
      categories={[category(), category({ categoryId: "c2", name: "Rice", sortOrder: 2, dishCount: 1 })]}
      dishes={[dish()]}
      categoryName=""
      categoryDescription=""
      categoryImage={draftFromSingle(null)}
      aiBusy={false}
      aiError={null}
      onCategoryDescription={noop}
      onCategoryImage={noop}
      onAiFillCategory={noop}
      editingCategory={null}
      categoryFormOpen={false}
      onAddCategory={noop}
      errors={{}}
      banner={null}
      notice={null}
      busy={false}
      confirmDelete={null}
      onCategoryName={noop}
      onSubmitCategory={noop}
      onEditCategory={noop}
      onCancelCategory={noop}
      onMove={noop}
      onDeleteCategory={noop}
      onToggle={noop}
      onAddDish={noop}
      onEditDish={noop}
      onAskDelete={noop}
      onConfirmDelete={noop}
      onCancelDelete={noop}
      {...over}
    />,
  );

describe("U3 M4 menu admin (AC1.4.4, AC1.4.5)", () => {
  test("AC1.4.5 each category shows its dish count with the singular form for one", () => {
    const html = render();
    expect(html).toContain("2 dishes");
    expect(html).toContain("1 dish<");
    expect(dishCountText(0)).toBe("0 dishes");
  });

  test("BR16.3 the first category cannot move up and the last cannot move down; the others can", () => {
    const html = render();
    const tag = (testId: string) =>
      html.match(new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`))?.[0] ?? "";
    expect(tag("m4-up-c1")).toContain('disabled=""');
    expect(tag("m4-down-c2")).toContain('disabled=""');
    expect(tag("m4-down-c1")).not.toContain('disabled=""');
    expect(tag("m4-up-c2")).not.toContain('disabled=""');
  });

  test("AC1.4.4 a dish row has Sold out and Hide toggles whose state is exposed with aria-pressed, plus badges", () => {
    const off = render();
    expect(off).toContain('data-testid="m4-soldout-d1"');
    expect(off).toContain('aria-pressed="false"');
    const on = render({ dishes: [dish({ soldOut: true, hidden: true })] });
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('aria-label="Back in stock"');
    expect(on).toContain('aria-label="Show"');
    expect(on).toContain(">Hidden<");
    expect(on).toContain(">Sold out<");
    expect(off).toContain('aria-label="Sold out"');
    expect(off).toContain('aria-label="Hide"');
  });

  test("FR3 row action buttons are icon buttons with aria-label and title, keeping their data-testid", () => {
    const html = render();
    for (const id of ["m4-edit-d1", "m4-delete-d1", "m4-rename-c1", "m4-delete-category-c1", "m4-up-c2"]) {
      const tag = html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
      expect(tag, id).toContain("aria-label=");
      expect(tag, id).toContain("title=");
    }
    expect(html).not.toContain(">Edit<");
    expect(html).not.toContain(">Rename<");
  });

  test("NFR10.3 touch targets: every button is a 44 px control (min-h-11) and icon buttons carry an aria-label", () => {
    const html = render();
    for (const button of html.match(/<button[^>]*>/g) ?? []) expect(button).toContain("min-h-11");
    expect(html).toContain('aria-label="Move Noodles up"');
    expect(html).toContain('aria-label="Move Rice down"');
  });

  test("NFR9.3 a dish image is small, lazy and sized; without one a letter tile shows", () => {
    expect(render({ dishes: [dish({ imageUrl: "/uploads/dish-x.png" })] })).toMatch(
      /<img src="\/uploads\/dish-x.png" alt="" width="48" height="48" loading="lazy"/,
    );
    expect(render()).toContain(">B<");
  });

  test("AC1.4.6 deleting asks first in a dialog; an ordered dish says it will be archived", () => {
    expect(render()).not.toContain("m4-confirm");
    const plain = render({ confirmDelete: dish() });
    expect(plain).toContain('data-testid="m4-confirm"');
    expect(plain).toContain("Delete Beef Pho?");
    expect(plain).toContain("removed from the menu");
    expect(render({ confirmDelete: dish({ everOrdered: true }) })).toContain("will be archived");
    expect(deleteDishMessage("archived", "Beef Pho")).toContain("archived");
    expect(deleteDishMessage("deleted", "Beef Pho")).toContain("deleted");
  });

  test("a taken category name shows under the name field; the in-use banner carries the server text", () => {
    const html = render({
      categoryFormOpen: true,
      errors: { name: "This category name is taken." },
      banner: "2 dishes",
    });
    expect(html).toContain('id="m4-category-name-error"');
    expect(html).toContain("This category name is taken.");
    expect(html).toContain('role="alert"');
    expect(html).toContain("2 dishes");
  });

  test("FR3.3 FR3.5 editing a category opens the form as Rename with its data loaded and offers Cancel", () => {
    const html = render({
      categoryFormOpen: true,
      editingCategory: "c1",
      categoryName: "Noodles",
      categoryDescription: "Hot soups",
    });
    expect(html).toContain("Rename category");
    expect(html).toContain('value="Noodles"');
    expect(html).toContain("Hot soups");
    expect(html).toContain('data-testid="m4-category-cancel"');
  });

  test("FR3.5 the create form also offers Cancel", () => {
    const html = render({ categoryFormOpen: true });
    expect(html).toContain("New category");
    expect(html).toContain('data-testid="m4-category-cancel"');
  });

  test("NFR6.21 a name with markup is text, never an element", () => {
    const html = render({
      dishes: [dish({ name: "<script>alert(1)</script>" })],
      categories: [category({ name: "<b>Bold</b>" })],
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Bold</b>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  test("FR2.2 categories and dishes are two tables; dishes have search, filters and sort, categories keep their order", () => {
    const html = render();
    expect(html).toMatch(/<table[^>]*data-testid="m4-categories"/);
    expect(html).toMatch(/<table[^>]*data-testid="m4-dishes"/);
    expect(html).toContain('aria-label="Search dishes"');
    expect(html).toContain("Add filter");
    // only the dish table is sortable: Dish, Category and Price headers
    expect(html.match(/aria-sort=/g)).toHaveLength(3);
  });

  test("FR2.2 FR1.2 a long dish list is paged", () => {
    const many = Array.from({ length: 12 }, (_, i) => dish({ dishId: `d${i}`, name: `Dish ${i}` }));
    const html = render({ dishes: many });
    expect(html).toContain("Showing 1-10 of 12");
    expect(html).toContain('data-testid="m4-dish-d9"');
    expect(html).not.toContain('data-testid="m4-dish-d10"');
    expect(html.match(/data-testid="data-table-pagination"/g)).toHaveLength(1); // categories are not paged
  });
});
