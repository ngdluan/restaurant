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
import { applySingleImage, draftFromSingle, type ImageDraft } from "../lib/image-draft.ts";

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
  const [image, setImage] = useState<ImageDraft>(() => draftFromSingle(null));
  const [formOpen, setFormOpen] = useState(false);

  function closeForm() {
    setForm(BLANK_INGREDIENT);
    setEditing(null);
    setEditingImage(null);
    setImage(draftFromSingle(null));
    setFormOpen(false);
  }
  /** The saved picture of the ingredient being edited (null for none), to know whether Save has to clear it. */
  const [editingImage, setEditingImage] = useState<string | null>(null);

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
    const { body, errors: local } = ingredientBody(form);
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }
    // The ingredient is saved first, then its picture (FR3.6: the drawer only changed the draft).
    const ok = await run(async () => {
      const saved = editing
        ? await adminApi.patchIngredient(editing, body)
        : await adminApi.createIngredient(body);
      try {
        await applySingleImage(Boolean(editingImage), image, {
          set: (blob) => adminApi.setIngredientImage(saved.ingredientId, blob),
          clear: () => adminApi.clearIngredientImage(saved.ingredientId),
          importPixabay: adminApi.importPixabay,
        });
      } catch (e) {
        // The ingredient is saved; keep the form open on it so the picture can be tried again.
        setEditing(saved.ingredientId);
        setEditingImage(editingImage);
        throw new ApiError(
          500,
          "INTERNAL",
          `The ingredient was saved, but its image was not: ${errorText(e)}`,
        );
      }
    });
    if (ok) closeForm();
  }

  async function remove(ingredient: AdminIngredientView) {
    if (await run(() => adminApi.deleteIngredient(ingredient.ingredientId))) {
      if (editing === ingredient.ingredientId) closeForm();
      setNotice(`${ingredient.name} was deleted.`);
    }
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
      image={image}
      formOpen={formOpen}
      onImage={setImage}
      onForm={setForm}
      onSubmit={submit}
      onAdd={() => {
        closeForm();
        setErrors({});
        setFormOpen(true);
      }}
      onEdit={(i) => {
        setFormOpen(true);
        setEditing(i.ingredientId);
        setForm({ name: i.name, unit: i.unit ?? "", stockQty: String(i.stockQty) });
        setEditingImage(i.imageUrl);
        setImage(draftFromSingle(i.imageUrl, i.imageSrcSet));
        setErrors({});
      }}
      onCancel={() => {
        closeForm();
        setErrors({});
      }}
      onDelete={(i) => void remove(i)}
    />
  );
}
