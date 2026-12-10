import { afterEach, describe, expect, test } from "bun:test";
import type { AdminCategoryView, AdminIngredientView, AiFillResult } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { BLANK_DISH, type DishForm, DishFormView } from "../src/components/dish-form-view.tsx";
import { acceptFill, applyFill, editedFields, requestFill, withoutTag } from "../src/lib/ai-fill.ts";
import { RATE_LIMIT_TEXT, UNAVAILABLE_TEXT } from "../src/lib/assistant.ts";
import { draftFromDish } from "../src/lib/image-draft.ts";

const categories: AdminCategoryView[] = [
  {
    categoryId: "c1",
    name: "Noodles",
    description: "",
    imageUrl: null,
    imageSrcSet: null,
    sortOrder: 1,
    dishCount: 0,
  },
];
const ing = { stockQty: 0, imageUrl: null, imageSrcSet: null };
const ingredients: AdminIngredientView[] = [
  { ingredientId: "i1", name: "Rice noodles", unit: "g", ...ing, usedIn: 0 },
  { ingredientId: "i2", name: "Beef", unit: "g", ...ing, usedIn: 0 },
];
const result = (over: Partial<AiFillResult> = {}): AiFillResult => ({
  description: "A warm noodle soup.",
  ingredientIds: ["i1", "i2"],
  categoryId: "c1",
  kcal: 450,
  newIngredientNames: ["Star anise"],
  aiSuggested: true,
  ...over,
});
const typed: DishForm = { ...BLANK_DISH, name: "Pho", sellingPrice: "65000", originalPrice: "70000" };

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
function fakeFetch(respond: () => Response | Error): { calls: number } {
  const state = { calls: 0 };
  globalThis.fetch = (async () => {
    state.calls++;
    const r = respond();
    if (r instanceof Error) throw r;
    return r;
  }) as unknown as typeof fetch;
  return state;
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("U8 Fill with AI logic (BR36.5)", () => {
  test("AC9.3.1 fills description, category, kcal and ingredients; both price fields and the name stay as typed", () => {
    const applied = applyFill(typed, result(), categories, ingredients);
    expect(applied.form).toEqual({
      ...typed,
      description: "A warm noodle soup.",
      categoryId: "c1",
      kcal: "450",
      ingredientIds: ["i1", "i2"],
    });
    expect(applied.form.sellingPrice).toBe("65000");
    expect(applied.form.originalPrice).toBe("70000");
    expect(applied.filled.sort()).toEqual(["categoryId", "description", "ingredientIds", "kcal"]);
    expect(applied.notInList).toEqual(["Star anise"]);
  });

  test("an unknown category or ingredient id, a null kcal and an empty description fill nothing and carry no label", () => {
    const applied = applyFill(
      { ...typed, description: "mine" },
      result({ categoryId: "nope", ingredientIds: ["zzz"], kcal: null, description: "  " }),
      categories,
      ingredients,
    );
    expect(applied.form).toEqual({ ...typed, description: "mine" });
    expect(applied.filled).toEqual([]);
  });

  test("a manual edit removes only that field's label", () => {
    const filled = ["description", "kcal", "categoryId"] as const;
    expect(withoutTag(filled, "kcal")).toEqual(["description", "categoryId"]);
    const before: DishForm = { ...typed, description: "AI text", kcal: "450" };
    expect(editedFields(before, { ...before, description: "mine" })).toEqual(["description"]);
    expect(editedFields(before, { ...before, sellingPrice: "1" })).toEqual([]);
    expect(editedFields(before, { ...before, ingredientIds: ["i1"] })).toEqual(["ingredientIds"]);
  });

  test("NFR6.47 acceptFill checks the shape again and keeps the price out", () => {
    expect(acceptFill(result())).toEqual(result());
    expect(acceptFill({ ...result(), sellingPrice: 1 })).toEqual(result());
    expect(acceptFill({ ...result(), kcal: 1.5 })).toBeNull();
    expect(acceptFill({ ...result(), ingredientIds: [1] })).toBeNull();
    expect(acceptFill({ description: 1 })).toBeNull();
    expect(acceptFill(null)).toBeNull();
  });
});

describe("U8 requestFill (AC9.3.3)", () => {
  test("a good answer returns the suggestion; the call is made once", async () => {
    const state = fakeFetch(() => json(200, result()));
    expect(await requestFill("Pho")).toEqual({ ok: true, result: result() });
    expect(state.calls).toBe(1);
  });

  test("502, network failure and a wrong shape give the 'unavailable' text; 429 gives the rate-limit text; no resend", async () => {
    const down = fakeFetch(() => json(502, { code: "ASSISTANT_UNAVAILABLE", message: "x" }));
    expect(await requestFill("Pho")).toEqual({ ok: false, text: UNAVAILABLE_TEXT });
    expect(down.calls).toBe(1);
    const offline = fakeFetch(() => new Error("offline"));
    expect(await requestFill("Pho")).toEqual({ ok: false, text: UNAVAILABLE_TEXT });
    expect(offline.calls).toBe(1);
    fakeFetch(() => json(200, { nope: true }));
    expect(await requestFill("Pho")).toEqual({ ok: false, text: UNAVAILABLE_TEXT });
    fakeFetch(() => json(429, { code: "RATE_LIMITED", message: "x" }));
    expect(await requestFill("Pho")).toEqual({ ok: false, text: RATE_LIMIT_TEXT });
  });
});

describe("U8 dish form with Fill with AI (US9.3)", () => {
  const noop = () => {};
  const view = (form: DishForm, ai?: Parameters<typeof DishFormView>[0]["ai"]) =>
    renderToStaticMarkup(
      <DishFormView
        title="Add dish"
        form={form}
        categories={categories}
        ingredients={ingredients}
        errors={{}}
        banner={null}
        busy={false}
        images={draftFromDish([])}
        progress={null}
        imageError={null}
        onForm={noop}
        onImages={noop}
        onSubmit={noop}
        onCancel={noop}
        {...(ai ? { ai } : {})}
      />,
    );
  const ai = (over: Partial<NonNullable<Parameters<typeof DishFormView>[0]["ai"]>> = {}) => ({
    loading: false,
    error: null,
    filled: [],
    notInList: [],
    onFill: noop,
    ...over,
  });

  test("the button is disabled while the name is empty and on once there is a name", () => {
    expect(view(BLANK_DISH, ai())).toMatch(/<button[^>]*disabled=""[^>]*data-testid="m5-fill-ai"/);
    expect(view(typed, ai())).not.toMatch(/<button[^>]*disabled=""[^>]*data-testid="m5-fill-ai"/);
    expect(view(typed, ai())).toContain(">Fill with AI<");
  });

  test("AC9.3.1 'AI suggested' labels sit beside the filled fields and never beside a price", () => {
    const html = view(typed, ai({ filled: ["description", "kcal", "categoryId", "ingredientIds"] }));
    for (const field of ["description", "kcal", "categoryId", "ingredientIds"])
      expect(html).toContain(`data-testid="ai-tag-${field}"`);
    expect(html).toContain("AI suggested");
    expect(html).not.toContain("ai-tag-sellingPrice");
    expect(html).not.toContain("ai-tag-originalPrice");
    expect(view(typed, ai())).not.toContain("AI suggested");
  });

  test("an AI error is a banner and the typed values stay in the form; new ingredient names are only information", () => {
    const html = view(
      { ...typed, description: "my words" },
      ai({ error: UNAVAILABLE_TEXT, notInList: ["Star anise", "Cloves"] }),
    );
    expect(html).toContain('data-testid="m5-ai-error"');
    expect(html).toContain(UNAVAILABLE_TEXT);
    expect(html).toContain("my words");
    expect(html).toContain("Not in your ingredient list: Star anise, Cloves");
  });

  test("a form without the AI prop (the older callers) has no AI button at all", () => {
    expect(view(typed)).not.toContain("m5-fill-ai");
  });
});
