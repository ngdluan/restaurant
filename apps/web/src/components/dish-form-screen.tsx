import type { AdminDishView } from "@app/contracts";
import { useNavigate } from "@tanstack/react-router";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, checkDishImageFile, dishImageErrorText, fieldErrors } from "../lib/admin.ts";
import { type AiField, applyFill, editedFields, requestFill } from "../lib/ai-fill.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { BLANK_DISH, type DishForm, DishFormView, dishBody, type PendingImage } from "./dish-form-view.tsx";

const formOf = (d: AdminDishView): DishForm => ({
  name: d.name,
  categoryId: d.categoryId,
  description: d.description,
  sellingPrice: String(d.sellingPrice),
  originalPrice: d.originalPrice === null ? "" : String(d.originalPrice),
  kcal: d.kcal === null ? "" : String(d.kcal),
  bestPick: d.bestPick,
  ingredientIds: d.ingredientIds,
});

/**
 * M5 for both create (no `dishId`) and edit. The dish goes as JSON first, then the image as raw bytes; if the image
 * fails the dish stays saved and the person stays here to try the image again (an edit of the saved dish).
 */
export function DishFormScreen({ dishId }: { dishId?: string }) {
  const navigate = useNavigate();
  const categories = useAsync(() => adminApi.listCategories(), "m5-categories");
  const ingredients = useAsync(() => adminApi.listIngredients(), "m5-ingredients");
  const dishes = useAsync(() => adminApi.listDishes(), `m5-dishes-${dishId ?? "new"}`);
  const [savedId, setSavedId] = useState<string | null>(dishId ?? null);
  const [form, setForm] = useState<DishForm>(BLANK_DISH);
  const [loaded, setLoaded] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  // U8 (US9.3): "Fill with AI". The form is only changed on success; the labels go when a field is edited by hand.
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState<AiField[]>([]);
  const [aiNotInList, setAiNotInList] = useState<string[]>([]);
  const formRef = useRef(form);
  formRef.current = form;

  function editForm(next: DishForm) {
    const edited = editedFields(formRef.current, next);
    if (edited.length > 0) setAiFilled((f) => f.filter((x) => !edited.includes(x)));
    setForm(next);
  }

  async function fillWithAi() {
    const name = formRef.current.name.trim();
    if (name === "" || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    const outcome = await requestFill(name);
    setAiLoading(false);
    if (!outcome.ok) {
      setAiError(outcome.text); // nothing on the form is touched
      return;
    }
    const applied = applyFill(formRef.current, outcome.result, categories.data ?? [], ingredients.data ?? []);
    setForm(applied.form);
    setAiFilled(applied.filled);
    setAiNotInList(applied.notInList);
  }

  const current = dishes.data?.find((d) => d.dishId === savedId) ?? null;

  useEffect(() => {
    if (!loaded && current) {
      setForm(formOf(current));
      setLoaded(true);
    }
  }, [loaded, current]);

  // The preview URL is released when it is replaced or the screen closes.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    input.current = event.target;
    const chosen = event.target.files?.[0] ?? null;
    setImageError(null);
    setRemoveImage(false);
    if (!chosen) return;
    const problem = checkDishImageFile(chosen);
    if (problem) {
      setImageError(problem);
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));
  }

  function dropImage() {
    setFile(null);
    setPreviewUrl(null);
    setImageError(null);
    setRemoveImage(true);
    if (input.current) input.current.value = "";
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { body, errors: local } = dishBody(form);
    setErrors(local);
    setBanner(null);
    setImageError(null);
    if (Object.keys(local).length > 0) return;
    setBusy(true);
    let id = savedId;
    try {
      if (id) await adminApi.patchDish(id, body);
      else {
        id = (await adminApi.createDish(body)).dishId;
        setSavedId(id);
      }
    } catch (e) {
      setErrors(fieldErrors(e));
      if (e instanceof ApiError && e.code === "NAME_TAKEN") setErrors({ name: e.message });
      else if (e instanceof ApiError && e.status === 403) setBanner(FORBIDDEN_TEXT);
      else if (!(e instanceof ApiError && e.status === 400)) setBanner(errorText(e));
      setBusy(false);
      return;
    }
    try {
      if (file) await adminApi.setDishImage(id, file);
      else if (removeImage && current?.imageUrl) await adminApi.clearDishImage(id);
    } catch (e) {
      // The dish is saved; stay here so the image can be tried again.
      setImageError(dishImageErrorText(e) ?? errorText(e));
      setBusy(false);
      dishes.reload();
      if (!dishId) void navigate({ to: "/m5/$dishId", params: { dishId: id }, replace: true });
      return;
    }
    setBusy(false);
    await navigate({ to: "/m4" });
  }

  const pending: PendingImage | null = file ? { name: file.name, size: file.size } : null;
  return (
    <DishFormView
      title={savedId ? "Edit dish" : "Add dish"}
      form={form}
      categories={categories.data ?? []}
      ingredients={ingredients.data ?? []}
      errors={errors}
      banner={banner}
      busy={busy}
      imageUrl={removeImage ? null : (current?.imageUrl ?? null)}
      pendingImage={pending}
      previewUrl={previewUrl}
      imageError={imageError}
      onForm={editForm}
      ai={{
        loading: aiLoading,
        error: aiError,
        filled: aiFilled,
        notInList: aiNotInList,
        onFill: fillWithAi,
      }}
      onSubmit={submit}
      onCancel={() => void navigate({ to: "/m4" })}
      onPickImage={pick}
      onRemoveImage={dropImage}
    />
  );
}
