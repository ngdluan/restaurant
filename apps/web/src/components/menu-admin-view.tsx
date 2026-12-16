import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import {
  ACTION_ICONS,
  Badge,
  Banner,
  Button,
  Card,
  Dialog,
  Field,
  formatMoney,
  IconButton,
  Input,
  Textarea,
} from "@app/ui";
import { Sparkles } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { ImageDraft } from "../lib/image-draft.ts";
import type { ColumnDef } from "./data-table.tsx";
import type { DataTableFilterDefinition } from "./data-table-filters.tsx";
import { ImageField } from "./image-field.tsx";
import { ImageFormLayout } from "./image-form-layout.tsx";
import { OverflowMenu } from "./overflow-menu.tsx";
import { QueryTable } from "./query-table.tsx";
import { TabList, TabPanel, Tabs } from "./tabs.tsx";
import { ToolbarRow } from "./toolbar-row.tsx";

export function dishCountText(count: number): string {
  return count === 1 ? "1 dish" : `${count} dishes`;
}

export function deleteDishMessage(result: "deleted" | "archived", name: string): string {
  return result === "deleted" ? `${name} was deleted.` : `${name} was archived (its past orders are kept).`;
}

/** Presentational M4: categories (rename, move up / down, delete) and the dish table with Hidden / Sold out. */
export function MenuAdminView({
  categories,
  dishes,
  categoryName,
  categoryDescription,
  categoryImage,
  aiBusy,
  aiError,
  editingCategory,
  categoryFormOpen,
  errors,
  banner,
  notice,
  busy,
  confirmDelete,
  onAddCategory,
  onCategoryDescription,
  onCategoryImage,
  onAiFillCategory,
  onCategoryName,
  onSubmitCategory,
  onEditCategory,
  onCancelCategory,
  onMove,
  onDeleteCategory,
  onToggle,
  onAddDish,
  onEditDish,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  categories: AdminCategoryView[];
  dishes: AdminDishView[];
  categoryName: string;
  categoryDescription: string;
  categoryImage: ImageDraft;
  aiBusy: boolean;
  aiError: string | null;
  onCategoryDescription: (text: string) => void;
  onCategoryImage: (next: ImageDraft) => void;
  /** FR6.3: writes the description from the category name; the form is only changed on success. */
  onAiFillCategory: () => void;
  editingCategory: string | null;
  /** The category form is only in the page while this is true (add or edit). */
  categoryFormOpen: boolean;
  onAddCategory: () => void;
  errors: Record<string, string>;
  banner: string | null;
  notice: string | null;
  busy: boolean;
  confirmDelete: AdminDishView | null;
  onCategoryName: (name: string) => void;
  onSubmitCategory: (event: FormEvent) => void;
  onEditCategory: (category: AdminCategoryView) => void;
  onCancelCategory: () => void;
  onMove: (category: AdminCategoryView, move: "up" | "down") => void;
  onDeleteCategory: (category: AdminCategoryView) => void;
  onToggle: (dish: AdminDishView, flag: "hidden" | "soldOut") => void;
  onAddDish: () => void;
  onEditDish: (dish: AdminDishView) => void;
  onAskDelete: (dish: AdminDishView) => void;
  onConfirmDelete: (dish: AdminDishView) => void;
  onCancelDelete: () => void;
}) {
  const [tab, setTab] = useState("dishes");
  const nameOfCategory = (id: string) => categories.find((c) => c.categoryId === id)?.name ?? "";
  const dishValue = (d: AdminDishView, id: string): unknown => {
    if (id === "category") return nameOfCategory(d.categoryId);
    if (id === "hidden" || id === "soldOut") return String(d[id]);
    return d[id as keyof AdminDishView];
  };
  const dishFilters: DataTableFilterDefinition[] = [
    {
      id: "categoryId",
      label: "Category",
      operators: ["exact"],
      options: categories.map((c) => ({ label: c.name, value: c.categoryId })),
      placeholder: "Choose a category",
    },
    {
      id: "hidden",
      label: "Visibility",
      operators: ["exact"],
      options: [
        { label: "Hidden", value: "true" },
        { label: "Shown", value: "false" },
      ],
      placeholder: "Choose visibility",
    },
    {
      id: "soldOut",
      label: "Stock",
      operators: ["exact"],
      options: [
        { label: "Sold out", value: "true" },
        { label: "In stock", value: "false" },
      ],
      placeholder: "Choose stock",
    },
  ];
  const categoryColumns: ColumnDef<AdminCategoryView, unknown>[] = [
    {
      id: "name",
      header: "Category",
      cell: ({ row }) => <span className="font-semibold">{row.original.name}</span>,
    },
    {
      id: "dishCount",
      header: "Dishes",
      cell: ({ row }) => (
        <span className="text-sm text-slate-600" data-testid={`m4-count-${row.original.categoryId}`}>
          {dishCountText(row.original.dishCount)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const c = row.original;
        const index = row.index;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <IconButton
              variant="outline"
              icon={ACTION_ICONS["move-up"].icon}
              label={`Move ${c.name} up`}
              disabled={busy || index === 0}
              onClick={() => onMove(c, "up")}
              data-testid={`m4-up-${c.categoryId}`}
            />
            <IconButton
              variant="outline"
              icon={ACTION_ICONS["move-down"].icon}
              label={`Move ${c.name} down`}
              disabled={busy || index === categories.length - 1}
              onClick={() => onMove(c, "down")}
              data-testid={`m4-down-${c.categoryId}`}
            />
            <IconButton
              variant="outline"
              icon={ACTION_ICONS.edit.icon}
              label={`Rename ${c.name}`}
              onClick={() => onEditCategory(c)}
              data-testid={`m4-rename-${c.categoryId}`}
            />
            <IconButton
              variant="danger"
              icon={ACTION_ICONS.delete.icon}
              label={`${ACTION_ICONS.delete.label} ${c.name}`}
              disabled={busy}
              onClick={() => onDeleteCategory(c)}
              data-testid={`m4-delete-category-${c.categoryId}`}
            />
          </div>
        );
      },
    },
  ];
  const dishColumns: ColumnDef<AdminDishView, unknown>[] = [
    {
      id: "name",
      accessorFn: (d) => d.name,
      header: "Dish",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="flex items-center gap-3">
            {d.imageUrl ? (
              <img
                src={d.imageUrl}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                className="size-12 rounded-lg object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-12 items-center justify-center rounded-lg bg-muted font-bold"
              >
                {d.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="font-semibold">{d.name}</span>
          </div>
        );
      },
    },
    {
      id: "category",
      accessorFn: (d) => nameOfCategory(d.categoryId),
      header: "Category",
      cell: ({ row }) => nameOfCategory(row.original.categoryId),
    },
    {
      id: "sellingPrice",
      accessorFn: (d) => d.sellingPrice,
      header: "Price",
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatMoney(row.original.sellingPrice)}
          {row.original.discountPct >= 1 ? ` (-${row.original.discountPct}%)` : ""}
        </span>
      ),
    },
    {
      id: "state",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.hidden ? <Badge tone="served">Hidden</Badge> : null}
          {row.original.soldOut ? <Badge tone="cancelled">Sold out</Badge> : null}
        </div>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const d = row.original;
        const soldOut = d.soldOut ? ACTION_ICONS["back-in-stock"] : ACTION_ICONS["sold-out"];
        const hidden = d.hidden ? ACTION_ICONS.show : ACTION_ICONS.hide;
        return (
          // FR7.2: never wraps. Wide screens show every button; below `lg` the secondary actions fold into "...".
          <div className="flex min-w-[7.5rem] flex-nowrap justify-end gap-2 whitespace-nowrap lg:min-w-[15rem]">
            <span className="hidden flex-nowrap gap-2 lg:flex">
              <IconButton
                variant="outline"
                icon={soldOut.icon}
                label={soldOut.label}
                aria-pressed={d.soldOut}
                disabled={busy}
                onClick={() => onToggle(d, "soldOut")}
                data-testid={`m4-soldout-${d.dishId}`}
              />
              <IconButton
                variant="outline"
                icon={hidden.icon}
                label={hidden.label}
                aria-pressed={d.hidden}
                disabled={busy}
                onClick={() => onToggle(d, "hidden")}
                data-testid={`m4-hidden-${d.dishId}`}
              />
            </span>
            <IconButton
              variant="outline"
              icon={ACTION_ICONS.edit.icon}
              label={`${ACTION_ICONS.edit.label} ${d.name}`}
              onClick={() => onEditDish(d)}
              data-testid={`m4-edit-${d.dishId}`}
            />
            <IconButton
              className="hidden lg:inline-flex"
              variant="danger"
              icon={ACTION_ICONS.delete.icon}
              label={`${ACTION_ICONS.delete.label} ${d.name}`}
              disabled={busy}
              onClick={() => onAskDelete(d)}
              data-testid={`m4-delete-${d.dishId}`}
            />
            <OverflowMenu
              className="lg:hidden"
              label={`More actions for ${d.name}`}
              testId={`m4-more-${d.dishId}`}
              items={[
                {
                  id: "soldOut",
                  label: soldOut.label,
                  icon: soldOut.icon,
                  pressed: d.soldOut,
                  disabled: busy,
                  onSelect: () => onToggle(d, "soldOut"),
                  testId: `m4-more-soldout-${d.dishId}`,
                },
                {
                  id: "hidden",
                  label: hidden.label,
                  icon: hidden.icon,
                  pressed: d.hidden,
                  disabled: busy,
                  onSelect: () => onToggle(d, "hidden"),
                  testId: `m4-more-hidden-${d.dishId}`,
                },
                {
                  id: "delete",
                  label: ACTION_ICONS.delete.label,
                  icon: ACTION_ICONS.delete.icon,
                  danger: true,
                  disabled: busy,
                  onSelect: () => onAskDelete(d),
                  testId: `m4-more-delete-${d.dishId}`,
                },
              ]}
            />
          </div>
        );
      },
    },
  ];

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Menu</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m4-notice">
          {notice}
        </Banner>
      ) : null}

      <Tabs
        idPrefix="m4"
        value={tab}
        onValueChange={setTab}
        label="Menu sections"
        tabs={[
          { value: "categories", label: "Categories", testId: "m4-tab-categories" },
          { value: "dishes", label: "Dishes", testId: "m4-tab-dishes" },
        ]}
      >
        <TabPanel value="categories" className="flex flex-col gap-2" data-testid="m4-panel-categories">
          <ToolbarRow lead={<TabList />}>
            {categoryFormOpen ? null : (
              <Button className="ml-auto" onClick={onAddCategory} data-testid="m4-add-category">
                Add category
              </Button>
            )}
          </ToolbarRow>
          {categoryFormOpen ? (
            <Card>
              <form
                onSubmit={onSubmitCategory}
                className="flex flex-col gap-3"
                data-testid="m4-category-form"
              >
                <h2 className="text-lg font-semibold">
                  {editingCategory ? "Edit category" : "Add category"}
                </h2>
                <ImageFormLayout
                  image={
                    <ImageField
                      label="Category image"
                      draft={categoryImage}
                      onDraft={onCategoryImage}
                      suggestedQuery={categoryName}
                      idPrefix="m4-category-image"
                    />
                  }
                >
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1">
                      <Field controlId="m4-category-name" label="Name" error={errors.name}>
                        <Input
                          id="m4-category-name"
                          value={categoryName}
                          maxLength={60}
                          onChange={(e) => onCategoryName(e.target.value)}
                          aria-describedby={errors.name ? "m4-category-name-error" : undefined}
                          data-testid="m4-category-name"
                        />
                      </Field>
                    </div>
                    <Button
                      variant="outline"
                      disabled={busy || aiBusy || categoryName.trim() === ""}
                      onClick={onAiFillCategory}
                      data-testid="m4-category-ai"
                    >
                      <Sparkles size={18} aria-hidden="true" />
                      {aiBusy ? "Writing…" : "Fill description with AI"}
                    </Button>
                  </div>
                  {aiError ? (
                    <Banner tone="error" data-testid="m4-category-ai-error">
                      {aiError}
                    </Banner>
                  ) : null}
                  <Field
                    controlId="m4-category-description"
                    label="Description (optional)"
                    error={errors.description}
                  >
                    <Textarea
                      id="m4-category-description"
                      value={categoryDescription}
                      maxLength={300}
                      onChange={(e) => onCategoryDescription(e.target.value)}
                      aria-describedby={errors.description ? "m4-category-description-error" : undefined}
                      data-testid="m4-category-description"
                    />
                  </Field>
                </ImageFormLayout>
                {errors.image ? (
                  <p role="alert" className="text-sm text-rose-800" data-testid="error-m4-image">
                    {errors.image}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <Button type="submit" disabled={busy} data-testid="m4-category-save">
                    {editingCategory ? "Save" : "Add category"}
                  </Button>
                  <Button variant="outline" onClick={onCancelCategory} data-testid="m4-category-cancel">
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}
          {/* The manager chooses the category order (up / down), so no sorting or paging here (FR2.2). */}
          <QueryTable
            data={categories}
            columns={categoryColumns}
            getRowId={(c) => c.categoryId}
            getValue={(c, id) => c[id as keyof AdminCategoryView]}
            sortable={false}
            paged={false}
            emptyText="No categories yet."
            testId="m4-categories"
            getRowProps={(c) => ({ "data-testid": `m4-category-${c.categoryId}` })}
          />
        </TabPanel>

        <TabPanel value="dishes" className="flex flex-col gap-2" data-testid="m4-panel-dishes">
          <QueryTable
            toolbarLead={<TabList />}
            toolbarExtra={
              <Button className="ml-auto" onClick={onAddDish} data-testid="m4-add-dish">
                Add dish
              </Button>
            }
            data={dishes}
            columns={dishColumns}
            getRowId={(d) => d.dishId}
            getValue={dishValue}
            searchText={(d) => d.name}
            searchLabel="Search dishes"
            filterDefinitions={dishFilters}
            emptyText="No dishes yet."
            testId="m4-dishes"
            getRowProps={(d) => ({ "data-testid": `m4-dish-${d.dishId}` })}
          />
        </TabPanel>
      </Tabs>

      {confirmDelete ? (
        <Dialog title={`Delete ${confirmDelete.name}?`} open data-testid="m4-confirm">
          <p className="mb-3 text-sm">
            {confirmDelete.everOrdered
              ? "This dish was ordered before, so it will be archived: past orders keep its name and price."
              : "This dish will be removed from the menu."}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onCancelDelete} data-testid="m4-confirm-cancel">
              Keep dish
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => onConfirmDelete(confirmDelete)}
              data-testid="m4-confirm-delete"
            >
              Delete dish
            </Button>
          </div>
        </Dialog>
      ) : null}
    </main>
  );
}
