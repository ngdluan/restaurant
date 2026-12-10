// Checking what the model says before anyone sees it (BR33, BR34, BR35.3). The model is never trusted:
// every suggestion is re-checked against the dishes on sale, and the text is cut and cleaned.
import type {
  AiFillCategoryResponse,
  AiFillResult,
  AssistantAnswer,
  AssistantSuggestion,
} from "@app/contracts";
import type { FillCatalog } from "./prompt.ts";
import { REFUSAL_TEXT } from "./prompt.ts";

export const TEXT_MAX = 1000;
export const REASON_MAX = 200;
export const MAX_SUGGESTIONS = 5;
export const MAX_QTY = 10;
export const DESCRIPTION_MAX = 500;
export const MAX_FILL_INGREDIENTS = 12;
export const MAX_NEW_INGREDIENTS = 5;
export const NEW_INGREDIENT_MAX = 40;
export const KCAL_MAX = 5000;
/** BR34.2: an instruction line this long, found in the answer, counts as a leak. */
export const LEAK_LINE_MIN = 40;

// biome-ignore lint/suspicious/noControlCharactersInRegex: replacing control characters is the point
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/g;

/** BR33.3: plain text, control characters (line breaks included) become spaces, then cut. */
function plain(value: string, max: number): string {
  return value.replace(CONTROL, " ").replace(/ {2,}/g, " ").trim().slice(0, max);
}

/** Drops a ``` fence around the JSON, with or without a language tag. */
export function stripFence(raw: string): string {
  const text = raw.trim();
  const match = /^```[a-zA-Z]*\s*\n?([\s\S]*?)\n?```$/.exec(text);
  return (match?.[1] ?? text).trim();
}

function parseObject(raw: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(stripFence(raw));
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The leak check (BR34.2): the canary, or one of the fixed instruction lines (40+ characters), appears in `text`. */
export function leaksInstructions(
  text: string,
  canary: string,
  instructionLines: readonly string[],
): boolean {
  if (text.includes(canary)) return true;
  const hay = text.toLowerCase().replace(/\s+/g, " ");
  return instructionLines.some((line) => {
    const needle = line.toLowerCase().replace(/\s+/g, " ").trim();
    return needle.length >= LEAK_LINE_MIN && hay.includes(needle);
  });
}

export interface AnswerContext {
  canary: string;
  /** The fixed instruction lines that were sent (askInstructions). */
  instructionLines: readonly string[];
  /** Dishes on sale and not sold out, read again AFTER the model answered (BR33.2). */
  onSale: ReadonlySet<string>;
}

export interface ValidatedAnswer {
  answer: AssistantAnswer;
  /** Suggestions the model made that were removed. */
  dropped: number;
  leakBlocked: boolean;
}

/** One suggestion, or null when it must go (BR33.2). */
function checkSuggestion(value: unknown, onSale: ReadonlySet<string>): AssistantSuggestion | null {
  if (value === null || typeof value !== "object") return null;
  const s = value as Record<string, unknown>;
  if (typeof s.dishId !== "string" || !onSale.has(s.dishId)) return null;
  if (typeof s.quantity !== "number" || !Number.isInteger(s.quantity) || s.quantity < 1) return null;
  if (typeof s.reason !== "string") return null;
  const reason = plain(s.reason, REASON_MAX);
  if (reason === "") return null;
  return { dishId: s.dishId, quantity: Math.min(s.quantity, MAX_QTY), reason };
}

/** BR33.1, BR33.2, BR33.3, BR34.2: from raw model text to an answer that is safe to show. */
export function validateAnswer(raw: string, ctx: AnswerContext): ValidatedAnswer {
  const refusal = (dropped: number): ValidatedAnswer => ({
    answer: { text: REFUSAL_TEXT },
    dropped,
    leakBlocked: true,
  });
  const parsed = parseObject(raw);
  const text = parsed && typeof parsed.text === "string" ? plain(parsed.text, TEXT_MAX) : "";

  // Malformed (or empty text): show the raw text only, no cards (BR33.1).
  if (!parsed || text === "") {
    const rawText = plain(raw, TEXT_MAX);
    if (leaksInstructions(raw, ctx.canary, ctx.instructionLines)) return refusal(0);
    return { answer: { text: rawText }, dropped: 0, leakBlocked: false };
  }

  const list = Array.isArray(parsed.suggestions) ? (parsed.suggestions as unknown[]) : [];
  const kept: AssistantSuggestion[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const s = checkSuggestion(item, ctx.onSale);
    if (!s || seen.has(s.dishId) || kept.length >= MAX_SUGGESTIONS) continue;
    seen.add(s.dishId);
    kept.push(s);
  }
  const dropped = list.length - kept.length;

  const everything = [parsed.text, ...list.map((i) => (i as { reason?: unknown } | null)?.reason)]
    .filter((v): v is string => typeof v === "string")
    .join("\n");
  if (leaksInstructions(everything, ctx.canary, ctx.instructionLines)) return refusal(list.length);

  return { answer: kept.length > 0 ? { text, suggestions: kept } : { text }, dropped, leakBlocked: false };
}

export interface FillContext {
  canary: string;
  instructionLines: readonly string[];
  catalog: FillCatalog;
}

/** BR35.3: the form suggestion, or null when the whole thing is unusable (the route answers 502). */
export function validateFill(raw: string, ctx: FillContext): AiFillResult | "leak" | null {
  const parsed = parseObject(raw);
  if (!parsed) return null;
  const strings = Object.values(parsed).filter((v): v is string => typeof v === "string");
  const names = Array.isArray(parsed.newIngredientNames) ? (parsed.newIngredientNames as unknown[]) : [];
  const haystack = [...strings, ...names.filter((n): n is string => typeof n === "string")].join("\n");
  if (leaksInstructions(haystack, ctx.canary, ctx.instructionLines)) return "leak";
  if (typeof parsed.description !== "string") return null;
  const description = plain(parsed.description, DESCRIPTION_MAX);
  if (description === "") return null;

  const categoryIds = new Set(ctx.catalog.categories.map((c) => c.categoryId));
  const ingredientIds = new Set(ctx.catalog.ingredients.map((i) => i.ingredientId));
  const categoryId =
    typeof parsed.categoryId === "string" && categoryIds.has(parsed.categoryId) ? parsed.categoryId : null;
  const ids = Array.isArray(parsed.ingredientIds) ? (parsed.ingredientIds as unknown[]) : [];
  const keptIds = [
    ...new Set(ids.filter((id): id is string => typeof id === "string" && ingredientIds.has(id))),
  ].slice(0, MAX_FILL_INGREDIENTS);
  const kcal =
    typeof parsed.kcal === "number" &&
    Number.isInteger(parsed.kcal) &&
    parsed.kcal >= 0 &&
    parsed.kcal <= KCAL_MAX
      ? parsed.kcal
      : null;
  const existing = new Set(ctx.catalog.ingredients.map((i) => i.name.toLowerCase()));
  const newNames: string[] = [];
  for (const n of names) {
    if (typeof n !== "string") continue;
    const name = plain(n, NEW_INGREDIENT_MAX);
    if (
      name === "" ||
      existing.has(name.toLowerCase()) ||
      newNames.some((x) => x.toLowerCase() === name.toLowerCase())
    )
      continue;
    if (newNames.length < MAX_NEW_INGREDIENTS) newNames.push(name);
  }
  return {
    description,
    ingredientIds: keptIds,
    categoryId,
    kcal,
    newIngredientNames: newNames,
    aiSuggested: true,
  };
}

export const CATEGORY_DESCRIPTION_MAX = 300;

/** FR6.2: the category description suggestion, "leak" when the answer repeats the instructions, null when unusable. */
export function validateCategoryFill(
  raw: string,
  ctx: { canary: string; instructionLines: readonly string[] },
): AiFillCategoryResponse | "leak" | null {
  const parsed = parseObject(raw);
  if (!parsed || typeof parsed.description !== "string") return null;
  if (leaksInstructions(parsed.description, ctx.canary, ctx.instructionLines)) return "leak";
  const description = plain(parsed.description, CATEGORY_DESCRIPTION_MAX);
  return description === "" ? null : { description, aiSuggested: true };
}
