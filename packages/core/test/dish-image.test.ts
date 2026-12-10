import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  DomainError,
} from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import {
  cleanupDishImage,
  clearDishImage,
  prepareDishImage,
  purgeOrphanDishImages,
  setDishImage,
} from "../src/menu-catalog/index.ts";
import { newUploadName } from "../src/uploads/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { makeJpeg, makePng } from "./image-fixtures.ts";
import { expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "u3-dish-image-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

const pad = (head: number[], total = 64) => {
  const out = new Uint8Array(total);
  out.set(head);
  return out;
};
// Real (small) images: the upload is now decoded and re-encoded as WebP, so padded signatures no longer pass.
const PNG = makePng(64, 64);
const JPEG = await makeJpeg(64, 64);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
const BMP = pad([0x42, 0x4d]);
const GIF = pad([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const dishId = () => fx.dishes[0]?.id ?? "";
const files = () => readdirSync(dir).sort();
const imagePath = () =>
  fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dishId())).get()?.imagePath;
const thrownBy = async (fn: () => Promise<unknown>, code: string) => {
  try {
    await fn();
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    if (error.code !== code) throw new Error(`expected ${code}, got ${error.code}`);
    return error;
  }
  throw new Error(`expected DomainError ${code}`);
};
const fieldOf = async (fn: () => Promise<unknown>) =>
  ((await thrownBy(fn, "VALIDATION_FAILED")).details as { fields: Record<string, string> }).fields.image;
const put = async (bytes: Uint8Array, id = dishId()) => {
  const prepared = await prepareDishImage(fx.database.db, id, bytes, dir);
  try {
    return fx.database.writeTx((tx) => setDishImage(tx, fx.actors.manager, id, prepared));
  } catch (error) {
    cleanupDishImage(prepared);
    throw error;
  }
};

describe("U3 dish image (BR15.4)", () => {
  test("AC1.4.3 PNG and JPEG are accepted and stored as WebP; the dish shows /uploads/<name>", async () => {
    const first = await put(PNG);
    expect(first.dish.imageUrl).toMatch(/^\/uploads\/dish-[0-9a-f]{32}\.webp$/);
    expect(first.info).toEqual({ action: "dish.image.put", targetId: dishId() });
    expect(files()).toHaveLength(1);
    const second = await put(JPEG);
    expect(second.dish.imageUrl).toMatch(/\.webp$/);
    expect(files()).toHaveLength(1); // the old file is removed after the commit
    expect(imagePath()).toBe(second.dish.imageUrl?.replace("/uploads/", ""));
  });

  test("AC1.4.3 rejections land on the image field: SVG, BMP, GIF, empty, over 5 MB; nothing is written", async () => {
    expect(await fieldOf(() => put(SVG))).toBe(DISH_IMAGE_TYPE_MESSAGE);
    expect(await fieldOf(() => put(BMP))).toBe(DISH_IMAGE_TYPE_MESSAGE);
    expect(await fieldOf(() => put(GIF))).toBe(DISH_IMAGE_TYPE_MESSAGE);
    expect(await fieldOf(() => put(new Uint8Array(0)))).toBe(DISH_IMAGE_TYPE_MESSAGE);
    const big = new Uint8Array(DISH_IMAGE_MAX_BYTES + 1);
    big.set(PNG);
    expect(await fieldOf(() => put(big))).toBe(DISH_IMAGE_SIZE_MESSAGE);
    expect(files()).toEqual([]);
  });

  test("BR15.4 an unknown or archived dish is NOT_FOUND before any file is written", async () => {
    await thrownBy(() => put(PNG, "missing"), "NOT_FOUND");
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.dishId, dishId())).run(),
    );
    await thrownBy(() => put(PNG), "NOT_FOUND");
    expect(files()).toEqual([]);
  });

  test("BR15.4 if the dish is archived between prepare and the transaction, set refuses and cleanup removes the file", async () => {
    const prepared = await prepareDishImage(fx.database.db, dishId(), PNG, dir);
    expect(files()).toHaveLength(1);
    fx.database.writeTx(({ db }) =>
      db.update(schema.dish).set({ archived: true }).where(eq(schema.dish.dishId, dishId())).run(),
    );
    expect(() =>
      fx.database.writeTx((tx) => setDishImage(tx, fx.actors.manager, dishId(), prepared)),
    ).toThrow();
    cleanupDishImage(prepared);
    expect(files()).toEqual([]);
  });

  test("BR15.4 Waiter and Kitchen cannot set or clear an image; the prepared file is left for cleanup", async () => {
    const prepared = await prepareDishImage(fx.database.db, dishId(), PNG, dir);
    for (const actor of [fx.actors.waiter, fx.actors.kitchen]) {
      expectDomainError(
        () => fx.database.writeTx((tx) => setDishImage(tx, actor, dishId(), prepared)),
        "FORBIDDEN",
      );
      expectDomainError(
        () => fx.database.writeTx((tx) => clearDishImage(tx, actor, dishId(), dir)),
        "FORBIDDEN",
      );
    }
    cleanupDishImage(prepared);
    expect(files()).toEqual([]);
    expect(imagePath()).toBeNull();
  });

  test("BR15.4 clearing removes the file after commit; clearing again changes nothing and logs nothing", async () => {
    await put(PNG);
    const cleared = fx.database.writeTx((tx) => clearDishImage(tx, fx.actors.manager, dishId(), dir));
    expect(cleared.dish.imageUrl).toBeNull();
    expect(cleared.info).toEqual({ action: "dish.image.delete", targetId: dishId() });
    expect(files()).toEqual([]);
    expect(fx.database.writeTx((tx) => clearDishImage(tx, fx.actors.manager, dishId(), dir)).info).toBeNull();
  });

  test("BR15.4 a rolled-back transaction keeps the old file (it is removed only after commit)", async () => {
    const first = await put(PNG);
    const old = first.dish.imageUrl?.replace("/uploads/", "") ?? "";
    const prepared = await prepareDishImage(fx.database.db, dishId(), JPEG, dir);
    expect(() =>
      fx.database.writeTx((tx) => {
        setDishImage(tx, fx.actors.manager, dishId(), prepared);
        throw new Error("boom");
      }),
    ).toThrow("boom");
    cleanupDishImage(prepared);
    expect(files()).toEqual([old]);
    expect(imagePath()).toBe(old);
  });

  test("NFR3.x start-up purge deletes unreferenced dish files and .tmp leftovers, keeps referenced and other prefixes", async () => {
    const kept = (await put(PNG)).dish.imageUrl?.replace("/uploads/", "") ?? "";
    const orphan = newUploadName("dish", "png");
    const logo = newUploadName("logo", "png");
    writeFileSync(join(dir, orphan), PNG);
    writeFileSync(join(dir, `${orphan}.tmp`), PNG);
    writeFileSync(join(dir, logo), PNG);
    const removed = purgeOrphanDishImages(fx.database.db, dir);
    expect(removed.sort()).toEqual([orphan, `${orphan}.tmp`].sort());
    expect(existsSync(join(dir, kept))).toBe(true);
    expect(existsSync(join(dir, logo))).toBe(true);
  });
});
