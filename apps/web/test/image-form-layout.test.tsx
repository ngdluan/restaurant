import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ImageField } from "../src/components/image-field.tsx";
import { ImageFormLayout } from "../src/components/image-form-layout.tsx";
import { BLANK_INGREDIENT, IngredientsView } from "../src/components/ingredients-view.tsx";
import { MenuAdminView } from "../src/components/menu-admin-view.tsx";
import { draftFromSingle } from "../src/lib/image-draft.ts";

const noop = () => {};
const field = (url: string | null) =>
  renderToStaticMarkup(
    <ImageField
      label="Category image"
      draft={draftFromSingle(url)}
      onDraft={noop}
      suggestedQuery="Noodles"
      idPrefix="t-img"
    />,
  );
const categoryForm = (editingCategory: string | null) =>
  renderToStaticMarkup(
    <MenuAdminView
      categories={[]}
      dishes={[]}
      categoryName=""
      categoryDescription=""
      categoryImage={draftFromSingle(null)}
      aiBusy={false}
      aiError={null}
      onCategoryDescription={noop}
      onCategoryImage={noop}
      onAiFillCategory={noop}
      editingCategory={editingCategory}
      categoryFormOpen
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
    />,
  );
const ingredientForm = () =>
  renderToStaticMarkup(
    <IngredientsView
      ingredients={[]}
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
    />,
  );

describe("two-column image form (FR1-FR3)", () => {
  test("FR1.1 the category form has an Add / Edit heading and a Name field", () => {
    expect(categoryForm(null)).toMatch(/<h2[^>]*>Add category<\/h2>/);
    const edit = categoryForm("c1");
    expect(edit).toMatch(/<h2[^>]*>Edit category<\/h2>/);
    expect(edit).toContain(">Name<");
    expect(edit).not.toContain("Rename category");
  });

  test("FR2.1 FR2.2 both forms use the 1:3 grid, the image on the left", () => {
    expect(renderToStaticMarkup(<ImageFormLayout image="IMG">FIELDS</ImageFormLayout>)).toContain(
      "md:grid-cols-[1fr_3fr]",
    );
    for (const html of [categoryForm(null), ingredientForm()]) {
      expect(html).toContain("md:grid-cols-[1fr_3fr]");
      expect(html.indexOf("-image-field")).toBeLessThan(html.indexOf("-name"));
    }
  });

  test("FR3.1 without an image the placeholder is one button, with no separate Add image button", () => {
    const html = field(null);
    const tag = html.match(/<button[^>]*data-testid="t-img-open"[^>]*>/)?.[0] ?? "";
    expect(tag).toContain('type="button"');
    expect(tag).toContain("aspect-square");
    expect(tag).toContain('aria-label="Add image"');
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).not.toContain("t-img-preview");
    expect(html).not.toContain("t-img-remove");
  });

  test("FR3.2 FR3.3 NFR1 with an image, icon buttons overlay it and show on hover, focus and touch", () => {
    const html = field("/uploads/x.png");
    expect(html).toContain('data-testid="t-img-preview"');
    for (const [id, name] of [
      ["t-img-open", "Change image"],
      ["t-img-remove", "Remove image"],
    ] as const) {
      const tag = html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
      expect(tag, id).toContain(`aria-label="${name}"`);
      expect(tag, id).toContain("opacity-0");
      expect(tag, id).toContain("group-hover:opacity-100");
      expect(tag, id).toContain("group-focus-within:opacity-100");
      expect(tag, id).toContain("pointer-coarse:opacity-100");
    }
    expect(html).not.toContain(">Change image<");
  });

  test("NFR2 every button of the field is a 44 px control", () => {
    for (const url of [null, "/uploads/x.png"])
      for (const button of field(url).match(/<button[^>]*>/g) ?? []) expect(button).toContain("min-h-11");
  });
});
