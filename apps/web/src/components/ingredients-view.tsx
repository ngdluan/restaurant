import type { AdminIngredientView } from "@app/contracts";
import { Banner, Button, Card, Field, Input } from "@app/ui";
import type { FormEvent } from "react";

export interface IngredientForm {
  name: string;
  unit: string;
}

export const BLANK_INGREDIENT: IngredientForm = { name: "", unit: "" };

export function usedInText(count: number): string {
  return count === 1 ? "Used in 1 dish" : `Used in ${count} dishes`;
}

/** An empty unit means "no unit" (BR17.1). */
export function ingredientBody(form: IngredientForm): { name: string; unit: string | null } {
  return { name: form.name, unit: form.unit.trim() === "" ? null : form.unit };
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
  onForm,
  onSubmit,
  onEdit,
  onCancel,
  onDelete,
}: {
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
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Ingredients</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m6-notice">
          {notice}
        </Banner>
      ) : null}
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="m6-form">
          <h2 className="text-lg font-semibold">{editing ? "Edit ingredient" : "Add ingredient"}</h2>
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
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} data-testid="m6-save">
              {editing ? "Save ingredient" : "Add ingredient"}
            </Button>
            {editing ? (
              <Button variant="outline" onClick={onCancel} data-testid="m6-cancel">
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </Card>
      <ul className="flex flex-col gap-2" data-testid="m6-ingredients">
        {ingredients.map((i) => (
          <li key={i.ingredientId}>
            <Card
              className="flex flex-wrap items-center gap-3"
              data-testid={`m6-ingredient-${i.ingredientId}`}
            >
              <span className="font-semibold">{i.name}</span>
              {i.unit ? <span className="text-sm text-slate-600">{i.unit}</span> : null}
              <span className="ml-auto text-sm" data-testid={`m6-used-${i.ingredientId}`}>
                {usedInText(i.usedIn)}
              </span>
              <Button variant="outline" onClick={() => onEdit(i)} data-testid={`m6-edit-${i.ingredientId}`}>
                Edit
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => onDelete(i)}
                data-testid={`m6-delete-${i.ingredientId}`}
              >
                Delete
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
