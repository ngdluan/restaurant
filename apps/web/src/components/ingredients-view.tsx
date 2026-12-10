import type { AdminIngredientView } from "@app/contracts";
import { ACTION_ICONS, Banner, Button, Card, Field, IconButton, Input } from "@app/ui";
import type { FormEvent } from "react";
import type { ImageDraft } from "../lib/image-draft.ts";
import type { ColumnDef } from "./data-table.tsx";
import { ImageField } from "./image-field.tsx";
import { ImageFormLayout } from "./image-form-layout.tsx";
import { QueryTable } from "./query-table.tsx";

export interface IngredientForm {
  name: string;
  unit: string;
  /** Stock quantity text, in the ingredient's unit (FR5.2). Empty means 0. */
  stockQty: string;
}

export const BLANK_INGREDIENT: IngredientForm = { name: "", unit: "", stockQty: "" };

const STOCK_TEXT = "Enter a number of 0 or more";

/** "" is 0; "1,5" and "1.5" read as 1.5; a negative or unreadable value is NaN (reported under the field). */
export function parseStock(text: string): number {
  const t = text.trim().replace(",", ".");
  if (t === "") return 0;
  return /^\d+(\.\d+)?$/.test(t) && Number.isFinite(Number(t)) ? Number(t) : Number.NaN;
}

export function usedInText(count: number): string {
  return count === 1 ? "Used in 1 dish" : `Used in ${count} dishes`;
}

/** An empty unit means "no unit" (BR17.1). */
export function ingredientBody(form: IngredientForm): {
  body: { name: string; unit: string | null; stockQty: number };
  errors: Record<string, string>;
} {
  const stock = parseStock(form.stockQty);
  return {
    body: {
      name: form.name,
      unit: form.unit.trim() === "" ? null : form.unit,
      stockQty: Number.isNaN(stock) ? 0 : stock,
    },
    errors: Number.isNaN(stock) ? { stockQty: STOCK_TEXT } : {},
  };
}

/** Presentational M6: ingredient list with usage counts, and the add / edit form. */
export function IngredientsView({
  ingredients,
  form,
  editing,
  errors,
  banner,
  notice,
  busy,
  image,
  formOpen,
  onImage,
  onForm,
  onSubmit,
  onAdd,
  onEdit,
  onCancel,
  onDelete,
}: {
  image: ImageDraft;
  /** The add / edit form shows only after "Add ingredient" or an edit icon, and closes on save or Cancel. */
  formOpen: boolean;
  onAdd: () => void;
  onImage: (next: ImageDraft) => void;
  ingredients: AdminIngredientView[];
  form: IngredientForm;
  editing: string | null;
  errors: Record<string, string>;
  banner: string | null;
  notice: string | null;
  busy: boolean;
  onForm: (next: IngredientForm) => void;
  onSubmit: (event: FormEvent) => void;
  onEdit: (ingredient: AdminIngredientView) => void;
  onCancel: () => void;
  onDelete: (ingredient: AdminIngredientView) => void;
}) {
  const columns: ColumnDef<AdminIngredientView, unknown>[] = [
    {
      id: "name",
      accessorFn: (i) => i.name,
      header: "Name",
      cell: ({ row }) => <span className="font-semibold">{row.original.name}</span>,
    },
    {
      id: "image",
      header: "Image",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.imageUrl ? (
          <img
            src={row.original.imageUrl}
            srcSet={row.original.imageSrcSet ?? undefined}
            sizes="48px"
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-md object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-md bg-muted text-slate-500"
          >
            {row.original.name.slice(0, 1).toUpperCase()}
          </span>
        ),
    },
    {
      id: "stockQty",
      accessorFn: (i) => i.stockQty,
      header: "Stock",
      cell: ({ row }) => (
        <span className="text-sm" data-testid={`m6-stock-${row.original.ingredientId}`}>
          {row.original.stockQty}
          {row.original.unit ? ` ${row.original.unit}` : ""}
        </span>
      ),
    },
    {
      id: "unit",
      accessorFn: (i) => i.unit ?? "",
      header: "Unit",
      cell: ({ row }) => <span className="text-sm text-slate-600">{row.original.unit ?? ""}</span>,
    },
    {
      id: "usedIn",
      accessorFn: (i) => i.usedIn,
      header: "Used in",
      cell: ({ row }) => (
        <span className="text-sm" data-testid={`m6-used-${row.original.ingredientId}`}>
          {usedInText(row.original.usedIn)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const i = row.original;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <IconButton
              variant="outline"
              icon={ACTION_ICONS.edit.icon}
              label={`${ACTION_ICONS.edit.label} ${i.name}`}
              onClick={() => onEdit(i)}
              data-testid={`m6-edit-${i.ingredientId}`}
            />
            <IconButton
              variant="danger"
              icon={ACTION_ICONS.delete.icon}
              label={`${ACTION_ICONS.delete.label} ${i.name}`}
              disabled={busy}
              onClick={() => onDelete(i)}
              data-testid={`m6-delete-${i.ingredientId}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Ingredients</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m6-notice">
          {notice}
        </Banner>
      ) : null}
      {formOpen ? null : (
        <div className="flex items-center gap-3">
          <Button className="ml-auto" onClick={onAdd} data-testid="m6-add">
            Add ingredient
          </Button>
        </div>
      )}
      {formOpen ? (
        <Card>
          <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="m6-form">
            <h2 className="text-lg font-semibold">{editing ? "Edit ingredient" : "Add ingredient"}</h2>
            <ImageFormLayout
              image={
                <ImageField
                  label="Ingredient image"
                  draft={image}
                  onDraft={onImage}
                  suggestedQuery={form.name}
                  idPrefix="m6-image"
                />
              }
            >
              <Field controlId="m6-name" label="Name" error={errors.name}>
                <Input
                  id="m6-name"
                  value={form.name}
                  maxLength={60}
                  onChange={(e) => onForm({ ...form, name: e.target.value })}
                  aria-describedby={errors.name ? "m6-name-error" : undefined}
                  data-testid="m6-name"
                  required
                />
              </Field>
              <Field controlId="m6-unit" label="Unit (optional)" error={errors.unit}>
                <Input
                  id="m6-unit"
                  value={form.unit}
                  maxLength={20}
                  onChange={(e) => onForm({ ...form, unit: e.target.value })}
                  aria-describedby={errors.unit ? "m6-unit-error" : undefined}
                  data-testid="m6-unit"
                />
              </Field>
              <Field controlId="m6-stock" label="Stock quantity (in the unit above)" error={errors.stockQty}>
                <Input
                  id="m6-stock"
                  inputMode="decimal"
                  value={form.stockQty}
                  onChange={(e) => onForm({ ...form, stockQty: e.target.value })}
                  aria-describedby={errors.stockQty ? "m6-stock-error" : undefined}
                  data-testid="m6-stock"
                />
              </Field>
            </ImageFormLayout>
            {errors.image ? (
              <p role="alert" className="text-sm text-rose-800" data-testid="error-m6-image">
                {errors.image}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} data-testid="m6-save">
                {editing ? "Save ingredient" : "Add ingredient"}
              </Button>
              <Button variant="outline" onClick={onCancel} data-testid="m6-cancel">
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      <QueryTable
        data={ingredients}
        columns={columns}
        getRowId={(i) => i.ingredientId}
        getValue={(i, id) => i[id as keyof AdminIngredientView]}
        searchText={(i) => i.name}
        searchLabel="Search ingredients"
        emptyText="No ingredients yet."
        testId="m6-ingredients"
        getRowProps={(i) => ({ "data-testid": `m6-ingredient-${i.ingredientId}` })}
      />
    </main>
  );
}
