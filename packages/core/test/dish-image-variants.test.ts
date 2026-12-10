import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  cleanupDishImage,
  clearDishImage,
  listOnSale,
  prepareDishImage,
  purgeOrphanDishImages,
  setDishImage,
} from "../src/menu-catalog/index.ts";
import { mainUploadName, uploadFamily, variantName, writeUploadFiles } from "../src/uploads/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { dimensionsOf, makeJpeg, makePng, makePngHeader, withExifOrientation } from "./image-fixtures.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "dish-variants-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

const HEX = "0123456789abcdef0123456789abcdef";
const main = `dish-${HEX}.webp`;
const dishId = () => fx.dishes[0]?.id ?? "";
const files = () => readdirSync(dir).sort();
const imagePath = () =>
  fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dishId())).get()?.imagePath;
const put = async (bytes: Uint8Array, id = dishId()) => {
  const prepared = await prepareDishImage(fx.database.db, id, bytes, dir);
  try {
    return fx.database.writeTx((tx) => setDishImage(tx, fx.actors.manager, id, prepared));
  } catch (error) {
    cleanupDishImage(prepared);
    throw error;
  }
};
const fileOf = (name: string) => Bun.file(join(dir, name));

describe("upload files: the copies of one dish image (FR1.4, FR1.6)", () => {
  test("a smaller copy is named dish-<hex>-w<N>.webp and belongs to the main name", () => {
    expect(variantName(main, 400)).toBe(`dish-${HEX}-w400.webp`);
    expect(uploadFamily(main)).toEqual([main, `dish-${HEX}-w400.webp`, `dish-${HEX}-w800.webp`]);
    expect(mainUploadName(`dish-${HEX}-w800.webp`)).toBe(main);
    expect(uploadFamily(`dish-${HEX}.png`)).toEqual([`dish-${HEX}.png`]); // an old image has no copies
  });

  test("writeUploadFiles removes every file already written when one write fails", () => {
    const bad = `dish-${HEX}-w400.webp`;
    // A directory in the way makes the rename of the second file fail.
    writeFileSync(join(dir, "placeholder"), "x");
    expect(() =>
      writeUploadFiles(dir, [
        { fileName: main, bytes: new Uint8Array([1]) },
        { fileName: `${bad}/x`, bytes: new Uint8Array([2]) },
      ]),
    ).toThrow();
    expect(files()).toEqual(["placeholder"]);
  });

  test("replace and clear remove the main file and all its copies", async () => {
    const first = (await put(makePng(3000, 2000))).dish.imageUrl;
    expect(files()).toHaveLength(3);
    await put(makePng(3000, 2000));
    expect(files()).toHaveLength(3); // the old three are gone, the new three are there
    expect(files().join()).not.toContain(first?.replace("/uploads/", "").replace(".webp", "") ?? "?");
    fx.database.writeTx((tx) => clearDishImage(tx, fx.actors.manager, dishId(), dir));
    expect(files()).toEqual([]);
  });

  test("start-up cleanup removes unreferenced copies and keeps the referenced image with its copies", async () => {
    await put(makePng(3000, 2000));
    const kept = files();
    const orphan = `dish-${"f".repeat(32)}`;
    for (const name of [`${orphan}.webp`, `${orphan}-w400.webp`, `${orphan}-w800.webp`, `${orphan}.webp.tmp`])
      writeFileSync(join(dir, name), "x");
    writeFileSync(join(dir, `logo-${"a".repeat(32)}-w400.webp`), "x"); // another prefix is never touched
    const removed = purgeOrphanDishImages(fx.database.db, dir);
    expect(removed).toHaveLength(4);
    expect(files()).toEqual([...kept, `logo-${"a".repeat(32)}-w400.webp`].sort());
    expect(existsSync(join(dir, `${orphan}-w400.webp`))).toBe(false);
  });
});

describe("dish image processing (FR1.1-FR1.5, FR2.1, FR2.3)", () => {
  test("a 3000x2000 photo becomes 1200, 800 and 400 px WebP copies; the 400 px copy is under 150 KB", async () => {
    const { dish } = await put(makePng(3000, 2000));
    expect(dish.imageUrl).toMatch(/^\/uploads\/dish-[0-9a-f]{32}\.webp$/);
    const name = dish.imageUrl?.replace("/uploads/", "") ?? "";
    expect(imagePath()).toBe(name);
    expect(files()).toEqual([name, variantName(name, 400), variantName(name, 800)].sort());
    expect(await dimensionsOf(await fileOf(name).bytes())).toEqual({
      width: 1200,
      height: 800,
      format: "webp",
    });
    expect((await dimensionsOf(await fileOf(variantName(name, 800)).bytes())).width).toBe(800);
    const small = await fileOf(variantName(name, 400)).bytes();
    expect((await dimensionsOf(small)).width).toBe(400);
    expect(small.byteLength).toBeLessThan(150 * 1024);
    expect(dish.imageSrcSet).toBe(
      `/uploads/${variantName(name, 400)} 400w, /uploads/${variantName(name, 800)} 800w, /uploads/${name} 1200w`,
    );
  });

  test("a 600 px photo is never enlarged: only the 400 px copy and a 600 px main file are made", async () => {
    const { dish } = await put(makePng(600, 400));
    const name = dish.imageUrl?.replace("/uploads/", "") ?? "";
    expect(files()).toEqual([name, variantName(name, 400)].sort());
    expect((await dimensionsOf(await fileOf(name).bytes())).width).toBe(600);
    // The srcset still lists the standard widths; the server answers the missing 800 px copy with the main file.
    expect(dish.imageSrcSet).toContain(`/uploads/${variantName(name, 800)} 800w`);
  });

  test("a photo narrower than the smallest size keeps its own width and makes only the main file", async () => {
    const { dish } = await put(makePng(300, 200));
    const name = dish.imageUrl?.replace("/uploads/", "") ?? "";
    expect(files()).toEqual([name]);
    expect((await dimensionsOf(await fileOf(name).bytes())).width).toBe(300);
  });

  test("a JPEG with EXIF orientation 6 comes out upright (height greater than width)", async () => {
    const jpeg = withExifOrientation(await makeJpeg(600, 400), 6);
    const { dish } = await put(jpeg);
    const name = dish.imageUrl?.replace("/uploads/", "") ?? "";
    const size = await dimensionsOf(await fileOf(name).bytes());
    expect(size.height).toBeGreaterThan(size.width);
    expect(size.width).toBe(400);
  });

  test("corrupt, empty, over 5 MB and SVG uploads are rejected on the image field and leave no file", async () => {
    const field = async (bytes: Uint8Array) => {
      let error: unknown;
      try {
        await put(bytes);
      } catch (e) {
        error = e;
      }
      return (error as { details?: { fields?: { image?: string } } }).details?.fields?.image;
    };
    const truncated = makePng(2000, 1500).subarray(0, 300);
    expect(await field(truncated)).toBeTruthy();
    expect(await field(new Uint8Array(0))).toBeTruthy();
    expect(await field(new Uint8Array([1, 2, 3, 4]))).toBeTruthy();
    expect(await field(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeTruthy();
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(makePng(10, 10));
    expect(await field(big)).toBe("Image must be 5 MB or smaller.");
    expect(files()).toEqual([]);
  });

  test("an image with too many pixels is rejected before any file is written", async () => {
    // Only the header claims 8000 x 6000 = 48 MP (over the limit); the file itself is tiny.
    const huge = makePngHeader(8000, 6000);
    let error: unknown;
    try {
      await put(huge);
    } catch (e) {
      error = e;
    }
    expect((error as { code?: string }).code).toBe("VALIDATION_FAILED");
    expect(files()).toEqual([]);
  });

  test("an old png/jpg image has a null srcset and a new image has three entries", async () => {
    fx.database.db
      .update(schema.dish)
      .set({ imagePath: `dish-${HEX}.png` })
      .where(eq(schema.dish.dishId, dishId()))
      .run();
    const old = listOnSale(fx.database.db).dishes.find((d) => d.dishId === dishId());
    expect(old?.imageUrl).toBe(`/uploads/dish-${HEX}.png`);
    expect(old?.imageSrcSet).toBeNull();
    const { dish } = await put(makePng(1400, 900));
    expect(dish.imageSrcSet?.split(", ")).toHaveLength(3);
    const fresh = listOnSale(fx.database.db).dishes.find((d) => d.dishId === dishId());
    expect(fresh?.imageSrcSet).toBe(dish.imageSrcSet);
  });
});
