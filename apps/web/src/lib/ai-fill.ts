// U8 (US9.3, BR36.5, Could): "Fill with AI" on the dish form. The server only SUGGESTS values; nothing exists until the
// manager presses Save. A failure changes nothing on the form. The price is never touched.
import type { AdminCategoryView, AdminIngredientView, AiFillResult } from "@app/contracts";
import type { DishForm } from "../components/dish-form-view.tsx";
import { ApiError, api } from "./api.ts";
import { ASSISTANT_TIMEOUT_MS, RATE_LIMIT_TEXT, UNAVAILABLE_TEXT } from "./assistant.ts";

export type AiField = "description" | "categoryId" | "kcal" | "ingredientIds";

export const AI_FIELD_LABELS: Record<AiField, string> = {
  description: "Description",
  categoryId: "Category",
  kcal: "Calories",
  ingredientIds: "Ingredients",
};

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** The body is checked again in the browser; a wrong shape is `null` (shown as unavailable). */
export function acceptFill(body: unknown): AiFillResult | null {
  const b = body as Partial<AiFillResult> | null;
  if (
    !b ||
    typeof b.description !== "string" ||
    !isStrings(b.ingredientIds) ||
    !isStrings(b.newIngredientNames)
  )
    return null;
  if (b.categoryId !== null && typeof b.categoryId !== "string") return null;
  if (b.kcal !== null && !(typeof b.kcal === "number" && Number.isInteger(b.kcal))) return null;
  return {
    description: b.description,
    ingredientIds: b.ingredientIds,
    categoryId: b.categoryId,
    kcal: b.kcal,
    newIngredientNames: b.newIngredientNames,
    aiSuggested: true,
  };
}

export type FillOutcome = { ok: true; result: AiFillResult } | { ok: false; text: string };

/** One call, never retried. 429 and every other failure give a message for the banner; the form keeps what it had. */
export async function requestFill(name: string): Promise<FillOutcome> {
  try {
    const body = await api<unknown>("POST", "/admin/dishes/ai-fill", {
      body: { name },
      key: null,
      retry: false,
      timeoutMs: ASSISTANT_TIMEOUT_MS,
    });
    const result = acceptFill(body);
    return result ? { ok: true, result } : { ok: false, text: UNAVAILABLE_TEXT };
  } catch (e) {
    if (e instanceof ApiError && e.code === "RATE_LIMITED") return { ok: false, text: RATE_LIMIT_TEXT };
    return { ok: false, text: UNAVAILABLE_TEXT };
  }
}

export interface AppliedFill {
  form: DishForm;
  /** The fields that carry the "AI suggested" label. */
  filled: AiField[];
  /** Ingredient names the AI proposed that are not in the list yet (shown as information, never created). */
  notInList: string[];
}

/** BR36.5: fill description, category, kcal and ingredients with real ids only; the price fields stay as they are. */
export function applyFill(
  form: DishForm,
  result: AiFillResult,
  categories: readonly AdminCategoryView[],
  ingredients: readonly AdminIngredientView[],
): AppliedFill {
  const filled: AiField[] = [];
  const next: DishForm = { ...form };
  if (result.description.trim() !== "") {
    next.description = result.description;
    filled.push("description");
  }
  if (result.categoryId !== null && categories.some((c) => c.categoryId === result.categoryId)) {
    next.categoryId = result.categoryId;
    filled.push("categoryId");
  }
  if (result.kcal !== null) {
    next.kcal = String(result.kcal);
    filled.push("kcal");
  }
  const known = new Set(ingredients.map((i) => i.ingredientId));
  const ids = [...new Set(result.ingredientIds.filter((id) => known.has(id)))];
  if (ids.length > 0) {
    next.ingredientIds = ids;
    filled.push("ingredientIds");
  }
  return { form: next, filled, notInList: result.newIngredientNames };
}

/** A manual edit of a field removes its label; the other labels stay. */
export function withoutTag(filled: readonly AiField[], field: AiField): AiField[] {
  return filled.filter((f) => f !== field);
}

/** Which labelled fields a form change touched (so their labels go away). */
export function editedFields(before: DishForm, after: DishForm): AiField[] {
  const out: AiField[] = [];
  if (before.description !== after.description) out.push("description");
  if (before.categoryId !== after.categoryId) out.push("categoryId");
  if (before.kcal !== after.kcal) out.push("kcal");
  if (before.ingredientIds.join(",") !== after.ingredientIds.join(",")) out.push("ingredientIds");
  return out;
}
