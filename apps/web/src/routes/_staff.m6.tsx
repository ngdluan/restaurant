import type { AdminIngredientView } from "@app/contracts";
import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import {
  BLANK_INGREDIENT,
  type IngredientForm,
  IngredientsView,
  ingredientBody,
} from "../components/ingredients-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";

export const Route = createFileRoute("/_staff/m6")({ component: IngredientsScreen });

/** M6: the ingredient list. An ingredient that a dish uses cannot be deleted; the message says how many dishes. */
function IngredientsScreen() {
  const ingredients = useAsync(() => adminApi.listIngredients(), "m6-ingredients");
  const [form, setForm] = useState<IngredientForm>(BLANK_INGREDIENT);
  const [editing, setEditing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setErrors({});
    setBanner(null);
    setNotice(null);
    try {
      await action();
      return true;
    } catch (e) {
      setErrors(fieldErrors(e));
      if (e instanceof ApiError && e.code === "NAME_TAKEN") setErrors({ name: e.message });
      else if (e instanceof ApiError && e.code === "CONFLICT_IN_USE") setBanner(e.message);
      else if (e instanceof ApiError && e.status === 403) setBanner(FORBIDDEN_TEXT);
      else if (!(e instanceof ApiError && e.status === 400)) setBanner(errorText(e));
      return false;
    } finally {
      setBusy(false);
      ingredients.reload();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = ingredientBody(form);
    const ok = await run(() =>
      editing ? adminApi.patchIngredient(editing, body) : adminApi.createIngredient(body),
    );
    if (ok) {
      setForm(BLANK_INGREDIENT);
      setEditing(null);
    }
  }

  async function remove(ingredient: AdminIngredientView) {
    if (await run(() => adminApi.deleteIngredient(ingredient.ingredientId)))
      setNotice(`${ingredient.name} was deleted.`);
  }

  return (
    <IngredientsView
      ingredients={ingredients.data ?? []}
      form={form}
      editing={editing}
      errors={errors}
      banner={banner ?? (ingredients.error ? errorText(ingredients.error) : null)}
      notice={notice}
      busy={busy}
      onForm={setForm}
      onSubmit={submit}
      onEdit={(i) => {
        setEditing(i.ingredientId);
        setForm({ name: i.name, unit: i.unit ?? "" });
        setErrors({});
      }}
      onCancel={() => {
        setEditing(null);
        setForm(BLANK_INGREDIENT);
        setErrors({});
      }}
      onDelete={(i) => void remove(i)}
    />
  );
}
