import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dimensionsOf, makePng, makePngHeader } from "../../../packages/core/test/image-fixtures.ts";
import { parseUploadName } from "../src/api/uploads.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T;
const dishId = () => h.fx.dishes[0]?.id ?? "";

const putImage = (cookie: string, body: BodyInit) =>
  h.api.handle(
    new Request(`http://localhost:3000/api/admin/dishes/${dishId()}/image`, {
      method: "PUT",
      headers: { Origin: ORIGIN, Cookie: cookie },
      body,
    }),
  );

interface Menu {
  dishes: { dishId: string; imageUrl: string | null; imageSrcSet: string | null }[];
}
const srcSetUrls = (srcSet: string) => srcSet.split(", ").map((entry) => entry.split(" ")[0] as string);

describe("dish image copies over HTTP (FR1.5, FR2.1-FR2.3)", () => {
  test("PUT a real photo: the admin view and the guest menu carry a srcset whose 3 URLs all serve image/webp", async () => {
    const manager = await h.login("manager");
    const res = await putImage(manager, makePng(3000, 2000));
    expect(res.status).toBe(200);
    const view = await json<{ imageUrl: string; imageSrcSet: string }>(res);
    expect(view.imageSrcSet.split(", ").map((e) => e.split(" ")[1])).toEqual(["400w", "800w", "1200w"]);

    const { code } = await h.openSession();
    const guest = (await h.join(code)).cookie;
    const menu = await json<Menu>(await h.call("GET", "/api/menu", { cookie: guest }));
    const shown = menu.dishes.find((d) => d.dishId === dishId());
    expect(shown?.imageSrcSet).toBe(view.imageSrcSet);

    const widths: number[] = [];
    for (const url of srcSetUrls(view.imageSrcSet)) {
      const file = await h.call("GET", url);
      expect(file.status, url).toBe(200);
      expect(file.headers.get("content-type")).toBe("image/webp");
      widths.push((await dimensionsOf(new Uint8Array(await file.arrayBuffer()))).width);
    }
    expect(widths).toEqual([400, 800, 1200]);
  });

  test("a copy that was not made is answered with the main file of the same image", async () => {
    const manager = await h.login("manager");
    const view = await json<{ imageUrl: string; imageSrcSet: string }>(
      await putImage(manager, makePng(600, 400)),
    );
    expect(readdirSync(h.uploadsDir)).toHaveLength(2); // the 400 px copy and the 600 px main file
    const w800 = srcSetUrls(view.imageSrcSet)[1] as string;
    const res = await h.call("GET", w800);
    expect(res.status).toBe(200);
    const main = await h.call("GET", view.imageUrl);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array(await main.arrayBuffer()));
    // Nothing is made up: a copy name whose main file is also missing is 404.
    expect((await h.call("GET", `/uploads/dish-${"9".repeat(32)}-w800.webp`)).status).toBe(404);
  });

  test("odd names are 404: wrong extension, logo prefix, an unknown width, traversal", async () => {
    const hex = "d".repeat(32);
    for (const name of [
      `dish-${hex}.webp`,
      `dish-${hex}-w400.png`,
      `logo-${hex}-w400.webp`,
      `dish-${hex}-w123.webp`,
    ])
      writeFileSync(join(h.uploadsDir, name), new Uint8Array([1]));
    for (const path of [
      `/uploads/dish-${hex}-w400.png`,
      `/uploads/logo-${hex}-w400.webp`,
      `/uploads/dish-${hex}-w123.webp`,
      `/uploads/dish-${hex}-w1200.webp`,
      `/uploads/..%2fdish-${hex}-w400.webp`,
    ])
      expect((await h.call("GET", path)).status, path).toBe(404);
    expect((await h.call("GET", `/uploads/dish-${hex}.webp`)).status).toBe(200);
  });

  test("corrupt, oversized-in-pixels and non-image uploads are 400 on the image field and leave no file", async () => {
    const manager = await h.login("manager");
    const bodies = [
      makePng(2000, 1500).subarray(0, 300),
      makePngHeader(8000, 6000),
      new Uint8Array([9, 9, 9, 9]),
    ];
    for (const body of bodies) {
      const res = await putImage(manager, body);
      expect(res.status).toBe(400);
      expect(Object.keys((await json<{ details: { fields: object } }>(res)).details.fields)).toEqual([
        "image",
      ]);
    }
    expect(readdirSync(h.uploadsDir)).toHaveLength(0);
  });

  test("parseUploadName names the width of a dish copy and refuses the rest", () => {
    const hex = "e".repeat(32);
    expect(parseUploadName(`dish-${hex}-w400.webp`)).toEqual({ prefixKey: "dish", ext: "webp", width: 400 });
    expect(parseUploadName(`dish-${hex}.webp`)).toEqual({ prefixKey: "dish", ext: "webp" });
    expect(parseUploadName(`dish-${hex}-w400.jpg`)).toBeNull();
    expect(parseUploadName(`logo-${hex}-w400.webp`)).toBeNull();
  });
});
