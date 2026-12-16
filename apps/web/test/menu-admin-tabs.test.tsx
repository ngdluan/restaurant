import { describe, expect, test } from "bun:test";
import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { MenuAdminView } from "../src/components/menu-admin-view.tsx";
import { OverflowMenu } from "../src/components/overflow-menu.tsx";
import { TabList, TabPanel, Tabs } from "../src/components/tabs.tsx";
import { draftFromSingle } from "../src/lib/image-draft.ts";

const noop = () => {};
const category: AdminCategoryView = {
  categoryId: "c1",
  name: "Noodles",
  description: "",
  imageUrl: null,
  imageSrcSet: null,
  sortOrder: 1,
  dishCount: 1,
};
const dish: AdminDishView = {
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
};
const render = (over: Partial<Parameters<typeof MenuAdminView>[0]> = {}) =>
  renderToStaticMarkup(
    <MenuAdminView
      categories={[category]}
      dishes={[dish]}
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

describe("FR7.1 menu admin tabs", () => {
  test("FR2.1 two tabs, Dishes selected first, with tab/tabpanel wiring and only that panel visible", () => {
    const html = render();
    expect(html).toContain('role="tablist"');
    expect(html).toMatch(
      /id="m4-tab-dishes"[^>]*aria-selected="true"|aria-selected="true"[^>]*id="m4-tab-dishes"/,
    );
    expect(html).toMatch(/aria-selected="false"[^>]*aria-controls="m4-panel-categories"/);
    expect(html).toMatch(/id="m4-panel-categories"[^>]*hidden=""/);
    expect(html).not.toMatch(/id="m4-panel-dishes"[^>]*hidden=""/);
  });

  test("FR3.1 the category form is not in the page while it is closed", () => {
    const html = render();
    expect(html).not.toContain('data-testid="m4-category-form"');
    expect(html).not.toContain('data-testid="m4-category-save"');
  });

  test("FR3.2 Add category is offered while the form is closed and hidden while it is open", () => {
    expect(render()).toContain('data-testid="m4-add-category"');
    expect(render({ categoryFormOpen: true })).not.toContain('data-testid="m4-add-category"');
  });

  test("the roving tabindex puts only the selected tab in the tab order", () => {
    const html = renderToStaticMarkup(
      <Tabs
        idPrefix="x"
        value="b"
        onValueChange={noop}
        label="Sections"
        tabs={[
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ]}
      >
        <TabPanel value="a">
          <TabList />
        </TabPanel>
        <TabPanel value="b">
          <TabList />
        </TabPanel>
      </Tabs>,
    );
    expect(html).toMatch(/id="x-tab-a"[^>]*tabindex="-1"/);
    expect(html).toMatch(/id="x-tab-b"[^>]*tabindex="0"/);
    expect(html).toMatch(/id="x-panel-a"[^>]*hidden=""/);
  });

  test("FR2.4 FR2.1 the tab list sits in the selected panel's toolbar row, before Add dish; one tablist only", () => {
    const html = render();
    expect(html.match(/role="tablist"/g)).toHaveLength(1);
    const dishes = html.slice(html.indexOf('id="m4-panel-dishes"'));
    const row = dishes.slice(dishes.indexOf('data-slot="toolbar"'));
    expect(row.indexOf('role="tablist"')).toBeLessThan(row.indexOf('aria-label="Search dishes"'));
    expect(row.indexOf('aria-label="Search dishes"')).toBeLessThan(row.indexOf('data-testid="m4-add-dish"'));
  });

  test("FR2.3 FR3.1 the Categories panel has a toolbar row with Add and no search; shell is max-w-6xl; testids kept", () => {
    const html = render();
    const cats = html.slice(html.indexOf('id="m4-panel-categories"'), html.indexOf('id="m4-panel-dishes"'));
    expect(cats).toContain('data-slot="toolbar"');
    expect(cats).toContain('data-testid="m4-add-category"');
    expect(cats).not.toContain('aria-label="Search');
    expect(html).toContain("max-w-6xl");
    expect(html).toContain('data-testid="m4-tab-dishes"');
    expect(html).toContain('data-testid="m4-tab-categories"');
  });

  test("the category form has description, image and an AI fill button; AI errors show", () => {
    const html = render({ categoryFormOpen: true, aiError: "AI is unavailable" });
    expect(html).toContain('data-testid="m4-category-description"');
    expect(html).toContain('data-testid="m4-category-image-field"');
    expect(html).toContain('data-testid="m4-category-ai"');
    expect(html).toContain("AI is unavailable");
  });

  test("the AI button is disabled without a name", () => {
    const tag = (html: string) => html.match(/<button[^>]*data-testid="m4-category-ai"[^>]*>/)?.[0] ?? "";
    expect(tag(render({ categoryFormOpen: true }))).toContain('disabled=""');
    expect(tag(render({ categoryFormOpen: true, categoryName: "Noodles" }))).not.toContain('disabled=""');
  });
});

describe("FR7.2 Dishes actions column", () => {
  test("the actions never wrap and have a minimum width; wide screens show all, narrow ones fold into the ... menu", () => {
    const html = render();
    const cell = html.match(/<div class="[^"]*flex-nowrap[^"]*"/)?.[0] ?? "";
    expect(cell).toContain("whitespace-nowrap");
    expect(cell).toContain("min-w-");
    expect(html).toContain('data-testid="m4-edit-d1"');
    expect(html).toContain('data-testid="m4-soldout-d1"');
    expect(html).toContain('data-testid="m4-delete-d1"');
    expect(html).toContain('data-testid="m4-more-d1"');
    expect(html).toContain('aria-label="More actions for Beef Pho"');
  });

  test("the overflow menu is closed by default (its items are not in the page until opened)", () => {
    const html = renderToStaticMarkup(
      <OverflowMenu
        label="More"
        testId="o"
        items={[{ id: "a", label: "Alpha", onSelect: noop, testId: "o-a" }]}
      />,
    );
    expect(html).toContain('data-testid="o"');
    expect(html).not.toContain('data-testid="o-a"');
  });
});
