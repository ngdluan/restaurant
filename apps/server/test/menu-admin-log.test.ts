import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { makePng } from "../../../packages/core/test/image-fixtures.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const PNG = makePng(64, 64);
const adminLines = () =>
  h.logs.filter((l) => l.includes('"admin.action"')).map((l) => JSON.parse(l) as Record<string, unknown>);
const catId = () => h.fx.categories[0]?.id ?? "";
const dishId = () => h.fx.dishes[0]?.id ?? "";

describe("U3 admin.action log (NFR14.13-NFR14.15)", () => {
  test("every committed change logs exactly one line with ids and field names, never names, descriptions or image bytes", async () => {
    const manager = await h.login("manager");
    const secretName = "Secret Dish Name";
    const secretDescription = "Secret description text";
    const created = await h.call("POST", "/api/admin/dishes", {
      cookie: manager,
      body: { name: secretName, description: secretDescription, categoryId: catId(), sellingPrice: 1000 },
    });
    const { dishId: newId } = (await created.json()) as { dishId: string };
    await h.call("PATCH", `/api/admin/dishes/${newId}`, {
      cookie: manager,
      body: { sellingPrice: 2000, bestPick: true },
      key: null,
    });
    await h.api.handle(
      new Request(`http://localhost:3000/api/admin/dishes/${newId}/image`, {
        method: "PUT",
        headers: { Origin: ORIGIN, Cookie: manager },
        body: PNG,
      }),
    );
    await h.call("PATCH", `/api/dishes/${newId}/availability`, {
      cookie: manager,
      body: { soldOut: true },
      key: null,
    });
    await h.call("DELETE", `/api/admin/dishes/${newId}/image`, { cookie: manager, key: null });
    await h.call("DELETE", `/api/admin/dishes/${newId}`, { cookie: manager, key: null });

    const lines = adminLines();
    expect(lines.map((l) => l.action)).toEqual([
      "dish.create",
      "dish.update",
      "dish.image.put",
      "dish.availability",
      "dish.image.delete",
      "dish.delete",
    ]);
    expect(lines[1]).toMatchObject({ targetId: newId, fields: ["sellingPrice", "bestPick"] });
    expect(lines[3]).toMatchObject({ fields: ["soldOut"] });
    const text = h.logs.join("\n");
    expect(text).not.toContain(secretName);
    expect(text).not.toContain(secretDescription);
    expect(text).not.toContain("iVBOR"); // no base64 of the image
    for (const l of lines) expect(typeof l.actorId).toBe("string");
  });

  test("categories and ingredients log their own action names", async () => {
    const manager = await h.login("manager");
    const cat = (await (
      await h.call("POST", "/api/admin/categories", { cookie: manager, body: { name: "Specials" } })
    ).json()) as {
      categoryId: string;
    };
    await h.call("PATCH", `/api/admin/categories/${cat.categoryId}`, {
      cookie: manager,
      body: { name: "Chef Specials" },
      key: null,
    });
    await h.call("PATCH", `/api/admin/categories/${cat.categoryId}`, {
      cookie: manager,
      body: { move: "up" },
      key: null,
    });
    await h.call("DELETE", `/api/admin/categories/${cat.categoryId}`, { cookie: manager, key: null });
    const ing = (await (
      await h.call("POST", "/api/admin/ingredients", { cookie: manager, body: { name: "Lime" } })
    ).json()) as {
      ingredientId: string;
    };
    await h.call("PATCH", `/api/admin/ingredients/${ing.ingredientId}`, {
      cookie: manager,
      body: { unit: "pc" },
      key: null,
    });
    await h.call("DELETE", `/api/admin/ingredients/${ing.ingredientId}`, { cookie: manager, key: null });
    expect(adminLines().map((l) => l.action)).toEqual([
      "category.create",
      "category.update",
      "category.move",
      "category.delete",
      "ingredient.create",
      "ingredient.update",
      "ingredient.delete",
    ]);
    expect(h.logs.join("\n")).not.toContain("Chef Specials");
  });

  test("a change that changes nothing returns 200 and logs nothing; a refused or failed request logs nothing", async () => {
    const manager = await h.login("manager");
    const waiter = await h.login("waiter");
    // Flag already at its value, move at the edge, patch with no change, clearing an image that is not there.
    expect(
      (
        await h.call("PATCH", `/api/dishes/${dishId()}/availability`, {
          cookie: manager,
          body: { soldOut: false },
          key: null,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await h.call("PATCH", `/api/admin/categories/${catId()}`, {
          cookie: manager,
          body: { move: "up" },
          key: null,
        })
      ).status,
    ).toBe(200);
    expect(
      (await h.call("PATCH", `/api/admin/dishes/${dishId()}`, { cookie: manager, body: {}, key: null }))
        .status,
    ).toBe(200);
    expect(
      (await h.call("DELETE", `/api/admin/dishes/${dishId()}/image`, { cookie: manager, key: null })).status,
    ).toBe(200);
    // Refused (403), invalid (400), conflict (409), unknown (404).
    expect(
      (
        await h.call("PATCH", `/api/dishes/${dishId()}/availability`, {
          cookie: waiter,
          body: { hidden: true },
          key: null,
        })
      ).status,
    ).toBe(403);
    expect((await h.call("POST", "/api/admin/dishes", { cookie: manager, body: { name: "" } })).status).toBe(
      400,
    );
    expect(
      (await h.call("POST", "/api/admin/categories", { cookie: manager, body: { name: "noodles" } })).status,
    ).toBe(409);
    expect((await h.call("DELETE", "/api/admin/dishes/missing", { cookie: manager, key: null })).status).toBe(
      404,
    );
    expect(adminLines()).toEqual([]);
  });
});
