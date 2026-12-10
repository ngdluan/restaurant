import type { AdminDishView } from "@app/contracts";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, dishImageErrorText, fieldErrors } from "../lib/admin.ts";
import { type AiField, applyFill, editedFields, requestFill } from "../lib/ai-fill.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import {
  applyDishImages,
  blobUrls,
  draftFromDish,
  emptyDraft,
  type ImageDraft,
  type SaveProgress,
} from "../lib/image-draft.ts";
import { BLANK_DISH, type DishForm, DishFormView, dishBody } from "./dish-form-view.tsx";

const formOf = (d: AdminDishView): DishForm => ({
  name: d.name,
  categoryId: d.categoryId,
  description: d.description,
  sellingPrice: String(d.sellingPrice),
  originalPrice: d.originalPrice === null ? "" : String(d.originalPrice),
  kcal: d.kcal === null ? "" : String(d.kcal),
  bestPick: d.bestPick,
  ingredientIds: d.ingredientIds,
  quantities: Object.fromEntries(d.ingredients.map((l) => [l.ingredientId, String(l.quantity)])),
});

/** A chosen ingredient without a quantity (e.g. just picked by "Fill with AI") starts at 1. */
const withDefaultQuantities = (form: DishForm): DishForm => ({
  ...form,
  quantities: {
    ...Object.fromEntries(form.ingredientIds.map((id) => [id, "1"])),
    ...Object.fromEntries(Object.entries(form.quantities).filter(([id]) => form.ingredientIds.includes(id))),
  },
});

/**
 * M5 for both create (no `dishId`) and edit. The dish goes as JSON first; then the image changes made in the drawer are
 * replayed (remove, add, order; FR3.6). If an image step fails the dish stays saved and the person stays here to retry.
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
  const [images, setImages] = useState<ImageDraft>(() => emptyDraft(8));
  const [imageError, setImageError] = useState<string | null>(null);
  const [progress, setProgress] = useState<SaveProgress | null>(null);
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
    setForm(withDefaultQuantities(applied.form));
    setAiFilled(applied.filled);
    setAiNotInList(applied.notInList);
  }

  const current = dishes.data?.find((d) => d.dishId === savedId) ?? null;

  useEffect(() => {
    if (!loaded && current) {
      setForm(formOf(current));
      setImages(draftFromDish(current.images));
      setLoaded(true);
    }
  }, [loaded, current]);

  // `blob:` URLs of chosen files are released when they leave the draft or the screen closes.
  const held = useRef<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(blobUrls(images));
    for (const url of held.current) if (!now.has(url)) URL.revokeObjectURL(url);
    held.current = now;
  }, [images]);
  useEffect(
    () => () => {
      for (const url of held.current) URL.revokeObjectURL(url);
    },
    [],
  );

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
      const original = current?.images ?? [];
      await applyDishImages(id, original, images, adminApi, setProgress);
    } catch (e) {
      // The dish is saved; stay here so the images can be tried again against the real state.
      setImageError(dishImageErrorText(e) ?? errorText(e));
      setProgress(null);
      setBusy(false);
      setLoaded(false);
      dishes.reload();
      if (!dishId) void navigate({ to: "/m5/$dishId", params: { dishId: id }, replace: true });
      return;
    }
    setProgress(null);
    setBusy(false);
    await navigate({ to: "/m4" });
  }

  return (
    <DishFormView
      title={savedId ? "Edit dish" : "Add dish"}
      form={form}
      categories={categories.data ?? []}
      ingredients={ingredients.data ?? []}
      errors={errors}
      banner={banner}
      busy={busy}
      images={images}
      progress={progress}
      imageError={imageError}
      onForm={editForm}
      onImages={setImages}
      ai={{
        loading: aiLoading,
        error: aiError,
        filled: aiFilled,
        notInList: aiNotInList,
        onFill: fillWithAi,
      }}
      onSubmit={submit}
      onCancel={() => void navigate({ to: "/m4" })}
    />
  );
}
