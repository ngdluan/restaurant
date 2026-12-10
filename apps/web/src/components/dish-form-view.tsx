import type { AdminCategoryView, AdminIngredientView, CreateDishBody } from "@app/contracts";
import { discountPct } from "@app/contracts";
import { Banner, Button, Card, Field, Input, Label, Textarea } from "@app/ui";
import type { ChangeEvent, FormEvent } from "react";
import { AI_FIELD_LABELS, type AiField } from "../lib/ai-fill.ts";
import { AiSuggestedTag } from "./assistant/AiSuggestedTag.tsx";
import { FillWithAiButton } from "./assistant/FillWithAiButton.tsx";

/** What the form needs to show "Fill with AI" (US9.3): the button state, the labelled fields and an error. */
export interface AiFormState {
  loading: boolean;
  error: string | null;
  filled: AiField[];
  notInList: string[];
  onFill: () => void;
}

export interface DishForm {
  name: string;
  categoryId: string;
  description: string;
  sellingPrice: string;
  originalPrice: string;
  kcal: string;
  bestPick: boolean;
  ingredientIds: string[];
}

export const BLANK_DISH: DishForm = {
  name: "",
  categoryId: "",
  description: "",
  sellingPrice: "",
  originalPrice: "",
  kcal: "",
  bestPick: false,
  ingredientIds: [],
};

const WHOLE_TEXT = "Enter a whole number from 0 to 100,000,000";
const KCAL_TEXT = "Enter a whole number from 0 to 10,000, or leave it empty";

/** "" is nothing (null); a number with a fraction, a sign or letters is NaN, which the form reports under the field. */
export function parseWhole(text: string): number | null {
  const t = text.trim().replace(/[,\s]/g, "");
  if (t === "") return null;
  return /^\d+$/.test(t) ? Number(t) : Number.NaN;
}

/**
 * The request body of the form, plus the errors that need no server: a missing or unreadable number. Other limits
 * (ranges, lengths, names, price order) are the server's call and come back per field (BR15.1, BR15.3).
 */
export function dishBody(form: DishForm): { body: CreateDishBody; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const selling = parseWhole(form.sellingPrice);
  const original = parseWhole(form.originalPrice);
  const kcal = parseWhole(form.kcal);
  if (selling === null || Number.isNaN(selling)) errors.sellingPrice = WHOLE_TEXT;
  if (original !== null && Number.isNaN(original)) errors.originalPrice = WHOLE_TEXT;
  if (kcal !== null && Number.isNaN(kcal)) errors.kcal = KCAL_TEXT;
  return {
    body: {
      name: form.name,
      categoryId: form.categoryId,
      description: form.description,
      sellingPrice: selling ?? 0,
      originalPrice: original !== null && !Number.isNaN(original) ? original : null,
      kcal: kcal !== null && !Number.isNaN(kcal) ? kcal : null,
      bestPick: form.bestPick,
      ingredientIds: form.ingredientIds,
    },
    errors,
  };
}

/** Shows the discount the server will compute (same function, so the number cannot differ), or says there is none. */
export function DiscountPreview({ original, selling }: { original: string; selling: string }) {
  const o = parseWhole(original);
  const s = parseWhole(selling);
  const pct = o === null || s === null || Number.isNaN(o) || Number.isNaN(s) ? 0 : discountPct(o, s);
  return (
    <p className="text-sm" data-testid="m5-discount" aria-live="polite">
      {pct >= 1 ? `Discount: -${pct}%` : "No discount"}
    </p>
  );
}

export interface PendingImage {
  name: string;
  size: number;
}

/** Presentational M5: the dish form (create and edit share it). Errors are shown under their own field. */
export function DishFormView({
  title,
  form,
  categories,
  ingredients,
  errors,
  banner,
  busy,
  imageUrl,
  pendingImage,
  previewUrl,
  imageError,
  onForm,
  onSubmit,
  onCancel,
  onPickImage,
  onRemoveImage,
  ai,
}: {
  title: string;
  form: DishForm;
  categories: AdminCategoryView[];
  ingredients: AdminIngredientView[];
  errors: Record<string, string>;
  banner: string | null;
  busy: boolean;
  imageUrl: string | null;
  pendingImage: PendingImage | null;
  previewUrl: string | null;
  imageError: string | null;
  onForm: (next: DishForm) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  onPickImage: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
  /** U8 (US9.3, Could): "Fill with AI". Absent means the form has no AI button (the screen decides). */
  ai?: AiFormState;
}) {
  const tag = (field: AiField) =>
    ai?.filled.includes(field) ? <AiSuggestedTag field={field} label={AI_FIELD_LABELS[field]} /> : null;
  const shown = previewUrl ?? imageUrl;
  function toggle(id: string) {
    const has = form.ingredientIds.includes(id);
    onForm({
      ...form,
      ingredientIds: has ? form.ingredientIds.filter((x) => x !== id) : [...form.ingredientIds, id],
    });
  }
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {ai?.error ? (
        <Banner tone="error" data-testid="m5-ai-error">
          {ai.error}
        </Banner>
      ) : null}
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="m5-form">
          <Field controlId="m5-name" label="Name" error={errors.name}>
            <Input
              id="m5-name"
              value={form.name}
              maxLength={80}
              onChange={(e) => onForm({ ...form, name: e.target.value })}
              aria-describedby={errors.name ? "m5-name-error" : undefined}
              data-testid="m5-name"
            />
          </Field>
          {ai ? (
            <div className="flex flex-col gap-1">
              <FillWithAiButton disabled={form.name.trim() === ""} loading={ai.loading} onClick={ai.onFill} />
              {ai.notInList.length > 0 ? (
                <p className="text-sm text-slate-700" data-testid="m5-ai-new-ingredients">
                  Not in your ingredient list: {ai.notInList.join(", ")}
                </p>
              ) : null}
            </div>
          ) : null}
          <Field controlId="m5-category" label="Category" error={errors.categoryId}>
            {tag("categoryId")}
            <select
              id="m5-category"
              className="min-h-11 rounded-lg border border-border bg-background px-3"
              value={form.categoryId}
              onChange={(e) => onForm({ ...form, categoryId: e.target.value })}
              aria-describedby={errors.categoryId ? "m5-category-error" : undefined}
              data-testid="m5-category"
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field controlId="m5-description" label="Description" error={errors.description}>
            {tag("description")}
            <Textarea
              id="m5-description"
              value={form.description}
              maxLength={500}
              onChange={(e) => onForm({ ...form, description: e.target.value })}
              aria-describedby={errors.description ? "m5-description-error" : undefined}
              data-testid="m5-description"
            />
          </Field>
          <Field controlId="m5-selling" label="Selling price (₫)" error={errors.sellingPrice}>
            <Input
              id="m5-selling"
              inputMode="numeric"
              value={form.sellingPrice}
              onChange={(e) => onForm({ ...form, sellingPrice: e.target.value })}
              aria-describedby={errors.sellingPrice ? "m5-selling-error" : undefined}
              data-testid="m5-selling"
            />
          </Field>
          <Field controlId="m5-original" label="Original price (₫, optional)" error={errors.originalPrice}>
            <Input
              id="m5-original"
              inputMode="numeric"
              value={form.originalPrice}
              onChange={(e) => onForm({ ...form, originalPrice: e.target.value })}
              aria-describedby={errors.originalPrice ? "m5-original-error" : undefined}
              data-testid="m5-original"
            />
          </Field>
          <DiscountPreview original={form.originalPrice} selling={form.sellingPrice} />
          <Field controlId="m5-kcal" label="Calories (kcal, optional)" error={errors.kcal}>
            {tag("kcal")}
            <Input
              id="m5-kcal"
              inputMode="numeric"
              value={form.kcal}
              onChange={(e) => onForm({ ...form, kcal: e.target.value })}
              aria-describedby={errors.kcal ? "m5-kcal-error" : undefined}
              data-testid="m5-kcal"
            />
          </Field>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={form.bestPick}
              onChange={(e) => onForm({ ...form, bestPick: e.target.checked })}
              data-testid="m5-bestpick"
            />
            Best Pick
          </label>
          <fieldset className="flex flex-col gap-1" data-testid="m5-ingredients">
            <legend className="text-sm font-medium">
              Ingredients
              {tag("ingredientIds")}
            </legend>
            {ingredients.map((i) => (
              <label key={i.ingredientId} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.ingredientIds.includes(i.ingredientId)}
                  onChange={() => toggle(i.ingredientId)}
                  data-testid={`m5-ingredient-${i.ingredientId}`}
                />
                {i.name}
                {i.unit ? <span className="text-sm text-slate-600">({i.unit})</span> : null}
              </label>
            ))}
            {errors.ingredientIds ? (
              <p role="alert" className="text-sm text-rose-800" data-testid="error-m5-ingredients">
                {errors.ingredientIds}
              </p>
            ) : null}
          </fieldset>
          <div className="flex flex-col gap-2">
            <Label htmlFor="m5-image">Image (JPEG, PNG or WebP, up to 5 MB)</Label>
            {shown ? (
              <img
                src={shown}
                alt=""
                width={160}
                height={160}
                className="size-40 rounded-lg object-cover"
                data-testid="m5-preview"
              />
            ) : null}
            <input
              id="m5-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPickImage}
              aria-describedby={imageError ? "m5-image-error" : undefined}
              data-testid="m5-image"
            />
            {pendingImage ? (
              <p className="text-sm text-slate-600" data-testid="m5-pending">
                {pendingImage.name}
              </p>
            ) : null}
            {imageUrl || pendingImage ? (
              <Button variant="outline" onClick={onRemoveImage} data-testid="m5-image-remove">
                Remove image
              </Button>
            ) : null}
            {imageError ? (
              <p
                id="m5-image-error"
                role="alert"
                className="text-sm text-rose-800"
                data-testid="error-m5-image"
              >
                {imageError}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} data-testid="m5-save">
              Save dish
            </Button>
            <Button variant="outline" onClick={onCancel} data-testid="m5-cancel">
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
