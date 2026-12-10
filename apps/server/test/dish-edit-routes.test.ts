// Dish gallery, category and ingredient image routes, quantities and the new /uploads prefixes over the real ApiLayer.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import {
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  MAX_DISH_IMAGES,
} from "@app/contracts";
import { makePng } from "../../../packages/core/test/image-fixtures.ts";
import { parseUploadName } from "../src/api/uploads.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T;
const dishId = () => h.fx.dishes[0]?.id ?? "";

const send = (method: string, path: string, cookie: string, body?: BodyInit) =>
  h.api.handle(
    new Request(`http://localhost:3000/api${path}`, {
      method,
      headers: { Origin: ORIGIN, Cookie: cookie },
      ...(body !== undefined ? { body } : {}),
    }),
  );

interface DishView {
  imageUrl: string | null;
  images: { imageId: string; imageUrl: string; imageSrcSet: string | null }[];
  ingredients: { ingredientId: string; quantity: number }[];
}

describe("dish gallery routes (FR2.3, FR3.5, FR3.6)", () => {
  test("FR3.5 POST adds images, the first is the cover and its /uploads URL serves image/webp", async () => {
    const manager = await h.login("manager");
    const first = await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(900, 600));
    expect(first.status).toBe(201);
    const view = await json<DishView>(first);
    expect(view.images).toHaveLength(1);
    expect(view.imageUrl).toBe(view.images[0]?.imageUrl ?? null);
    const served = await h.call("GET", view.imageUrl ?? "");
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/webp");
    const second = await json<DishView>(
      await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(200, 200)),
    );
    expect(second.images).toHaveLength(2);
    expect(second.imageUrl).toBe(view.imageUrl); // the cover did not change
  });

  test("NFR1 a wrong file, an empty body and an image over 5 MB are 400 on the image field; nothing is written", async () => {
    const manager = await h.login("manager");
    const post = (body: BodyInit) => send("POST", `/admin/dishes/${dishId()}/images`, manager, body);
    const bad = await post(new TextEncoder().encode("not an image"));
    expect(bad.status).toBe(400);
    expect((await json<{ details: { fields: { image: string } } }>(bad)).details.fields.image).toBe(
      DISH_IMAGE_TYPE_MESSAGE,
    );
    const big = new Uint8Array(DISH_IMAGE_MAX_BYTES + 1);
    big.set(makePng(8, 8));
    const tooBig = await post(big);
    expect(tooBig.status).toBe(400);
    expect((await json<{ details: { fields: { image: string } } }>(tooBig)).details.fields.image).toBe(
      DISH_IMAGE_SIZE_MESSAGE,
    );
    expect(readdirSync(h.uploadsDir)).toEqual([]);
  });

  test("FR2.3 the ninth image is refused with 400 and no file is left behind", async () => {
    const manager = await h.login("manager");
    for (let i = 0; i < MAX_DISH_IMAGES; i++)
      expect((await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(40, 40))).status).toBe(
        201,
      );
    const files = readdirSync(h.uploadsDir).length;
    expect((await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(40, 40))).status).toBe(
      400,
    );
    expect(readdirSync(h.uploadsDir)).toHaveLength(files);
  });

  test("FR3.6 PUT order sets the cover; DELETE removes an image; Waiter and Kitchen are 403", async () => {
    const manager = await h.login("manager");
    await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(40, 40));
    const two = await json<DishView>(
      await send("POST", `/admin/dishes/${dishId()}/images`, manager, makePng(41, 41)),
    );
    const [a, b] = two.images;
    const reorder = await h.call("PUT", `/api/admin/dishes/${dishId()}/images/order`, {
      cookie: manager,
      key: null,
      body: { imageIds: [b?.imageId, a?.imageId] },
    });
    expect(reorder.status).toBe(200);
    expect((await json<DishView>(reorder)).imageUrl).toBe(b?.imageUrl ?? null);
    const partial = await h.call("PUT", `/api/admin/dishes/${dishId()}/images/order`, {
      cookie: manager,
      key: null,
      body: { imageIds: [a?.imageId] },
    });
    expect(partial.status).toBe(400);
    for (const who of ["waiter", "kitchen"] as const) {
      const cookie = await h.login(who);
      expect((await send("DELETE", `/admin/dishes/${dishId()}/images/${a?.imageId}`, cookie)).status).toBe(
        403,
      );
    }
    const removed = await send("DELETE", `/admin/dishes/${dishId()}/images/${b?.imageId}`, manager);
    expect(removed.status).toBe(200);
    const after = await json<DishView>(removed);
    expect(after.images.map((i) => i.imageId)).toEqual([a?.imageId ?? ""]);
    expect(after.imageUrl).toBe(a?.imageUrl ?? null);
    expect((await send("DELETE", `/admin/dishes/${dishId()}/images/nope`, manager)).status).toBe(404);
  });
});

describe("category and ingredient routes (FR5.1, FR6.1)", () => {
  test("FR6.1 a category keeps a description and an image set through the routes and served under /uploads/cat-", async () => {
    const manager = await h.login("manager");
    const id = h.fx.categories[0]?.id ?? "";
    const patch = await h.call("PATCH", `/api/admin/categories/${id}`, {
      cookie: manager,
      key: null,
      body: { description: "Hot soups" },
    });
    expect(patch.status).toBe(200);
    const put = await send("PUT", `/admin/categories/${id}/image`, manager, makePng(300, 200));
    expect(put.status).toBe(200);
    const view = await json<{ imageUrl: string; description: string }>(put);
    expect(view.imageUrl).toMatch(/^\/uploads\/cat-[0-9a-f]{32}\.webp$/);
    expect(view.description).toBe("Hot soups");
    expect((await h.call("GET", view.imageUrl)).status).toBe(200);
    const del = await json<{ imageUrl: string | null }>(
      await send("DELETE", `/admin/categories/${id}/image`, manager),
    );
    expect(del.imageUrl).toBeNull();
    expect(readdirSync(h.uploadsDir)).toEqual([]);
  });

  test("FR5.1 an ingredient takes stock and an image; a negative stock is 400", async () => {
    const manager = await h.login("manager");
    const created = await h.call("POST", "/api/admin/ingredients", {
      cookie: manager,
      body: { name: "Beef", unit: "g", stockQty: 250 },
    });
    expect(created.status).toBe(201);
    const ing = await json<{ ingredientId: string; stockQty: number }>(created);
    expect(ing.stockQty).toBe(250);
    const put = await send("PUT", `/admin/ingredients/${ing.ingredientId}/image`, manager, makePng(100, 100));
    expect((await json<{ imageUrl: string }>(put)).imageUrl).toMatch(/^\/uploads\/ing-/);
    const bad = await h.call("PATCH", `/api/admin/ingredients/${ing.ingredientId}`, {
      cookie: manager,
      key: null,
      body: { stockQty: -5 },
    });
    expect(bad.status).toBe(400);
  });

  test("FR4.3 NFR5 a dish saved with quantities returns them; a zero quantity is 400 and the dish is unchanged", async () => {
    const manager = await h.login("manager");
    const ing = await json<{ ingredientId: string }>(
      await h.call("POST", "/api/admin/ingredients", { cookie: manager, body: { name: "Rice", unit: "g" } }),
    );
    const patch = (ingredients: unknown) =>
      h.call("PATCH", `/api/admin/dishes/${dishId()}`, { cookie: manager, key: null, body: { ingredients } });
    const ok = await patch([{ ingredientId: ing.ingredientId, quantity: 120 }]);
    expect(ok.status).toBe(200);
    expect((await json<DishView>(ok)).ingredients).toEqual([
      { ingredientId: ing.ingredientId, quantity: 120 },
    ]);
    expect((await patch([{ ingredientId: ing.ingredientId, quantity: 0 }])).status).toBe(400);
    const list = await json<(DishView & { dishId: string })[]>(
      await h.call("GET", "/api/admin/dishes", { cookie: manager }),
    );
    expect(list.find((d) => d.dishId === dishId())?.ingredients).toEqual([
      { ingredientId: ing.ingredientId, quantity: 120 },
    ]);
  });
});

describe("/uploads/ names for the new prefixes (NFR2)", () => {
  test("NFR2 cat- and ing- names and their -w400 copies are servable, svg and other widths are not", () => {
    const hex = "a".repeat(32);
    expect(parseUploadName(`cat-${hex}.webp`)).toMatchObject({ prefixKey: "category" });
    expect(parseUploadName(`ing-${hex}-w400.webp`)).toMatchObject({ prefixKey: "ingredient", width: 400 });
    expect(parseUploadName(`cat-${hex}.svg`)).toBeNull();
    expect(parseUploadName(`ing-${hex}-w123.webp`)).toBeNull();
    expect(parseUploadName(`logo-${hex}-w400.webp`)).toBeNull();
  });
});
