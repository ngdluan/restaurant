import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UPLOAD_EXTENSIONS } from "@app/contracts";
import {
  newUploadName,
  purgeOrphans,
  removeUploadAfterCommit,
  removeUploadFile,
  sniffImage,
  uploadNamePattern,
  writeUploadFile,
} from "../src/uploads/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "u3-uploads-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

// ---- sample bytes, built here (no real images) ----
const pad = (head: number[], total = 64) => {
  const out = new Uint8Array(total);
  out.set(head);
  return out;
};
const PNG = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = pad([0xff, 0xd8, 0xff, 0xe0]);
const WEBP = pad([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>');
const EXE = pad([0x4d, 0x5a, 0x90, 0x00]);

const hex = (c: string) => c.repeat(32);
const files = () => readdirSync(dir).sort();

describe("U3 uploads: image sniffing", () => {
  test("BR15.4 a dish accepts JPEG, PNG and WebP, found from the bytes", () => {
    expect(sniffImage(PNG, UPLOAD_EXTENSIONS.dish)).toEqual({ mime: "image/png", ext: "png" });
    expect(sniffImage(JPEG, UPLOAD_EXTENSIONS.dish)).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(sniffImage(WEBP, UPLOAD_EXTENSIONS.dish)).toEqual({ mime: "image/webp", ext: "webp" });
  });

  test("NFR6.18 a dish image is never an SVG, while a logo still may be", () => {
    expect(sniffImage(SVG, UPLOAD_EXTENSIONS.dish)).toBeNull();
    expect(sniffImage(SVG, UPLOAD_EXTENSIONS.logo)?.ext).toBe("svg");
    expect(sniffImage(SVG)?.ext).toBe("svg"); // default: every type
  });

  test("BR15.4 a program renamed to .jpg, an empty file and plain text are not images", () => {
    expect(sniffImage(EXE, UPLOAD_EXTENSIONS.dish)).toBeNull();
    expect(sniffImage(new Uint8Array(0), UPLOAD_EXTENSIONS.dish)).toBeNull();
    expect(sniffImage(new TextEncoder().encode("just text"), UPLOAD_EXTENSIONS.dish)).toBeNull();
  });
});

describe("U3 uploads: names and files", () => {
  test("NFR6.15 a new name is the prefix, 32 random hex characters and the real extension, and never repeats", () => {
    const a = newUploadName("dish", "webp");
    const b = newUploadName("dish", "webp");
    expect(a).toMatch(/^dish-[0-9a-f]{32}\.webp$/);
    expect(a).not.toBe(b);
    expect(newUploadName("logo", "svg")).toMatch(/^logo-[0-9a-f]{32}\.svg$/);
  });

  test("NFR6.18 the dish name pattern refuses .svg, another prefix and path tricks", () => {
    const dish = uploadNamePattern("dish");
    expect(dish.test(`dish-${hex("a")}.png`)).toBe(true);
    expect(dish.test(`dish-${hex("a")}.svg`)).toBe(false);
    expect(dish.test(`logo-${hex("a")}.png`)).toBe(false);
    expect(dish.test(`../dish-${hex("a")}.png`)).toBe(false);
    expect(dish.test(`dish-${hex("a")}.png.tmp`)).toBe(false);
    expect(uploadNamePattern("logo").test(`logo-${hex("a")}.svg`)).toBe(true);
  });

  test("NFR4.7 writeUploadFile leaves the final file and no .tmp, and creates the folder", () => {
    const target = join(dir, "nested", "uploads");
    const name = newUploadName("dish", "png");
    writeUploadFile(target, name, PNG);
    expect(readdirSync(target)).toEqual([name]);
    expect(new Uint8Array(readFileSync(join(target, name)))).toEqual(PNG);
  });

  test("NFR4.7 a failing write removes the temporary file and rethrows", () => {
    // A name with a missing sub-folder makes writeFileSync fail after the folder check.
    expect(() => writeUploadFile(dir, join("missing-sub", "x.png"), PNG)).toThrow();
    expect(files()).toEqual([]);
  });

  test("NFR4.7 removeUploadFile removes a file and is silent for a missing one", () => {
    const name = newUploadName("dish", "png");
    writeUploadFile(dir, name, PNG);
    removeUploadFile(dir, name);
    expect(files()).toEqual([]);
    expect(() => removeUploadFile(dir, name)).not.toThrow();
  });
});

describe("U3 uploads: removal after commit", () => {
  test("BR15.4 the file is deleted only once the transaction has committed", () => {
    const name = newUploadName("dish", "png");
    writeUploadFile(dir, name, PNG);
    fx.database.writeTx((tx) => {
      removeUploadAfterCommit(tx, "dish", dir, name);
      expect(existsSync(join(dir, name))).toBe(true); // still there inside the transaction
    });
    expect(files()).toEqual([]);
  });

  test("BR15.4 a rolled-back transaction keeps the file", () => {
    const name = newUploadName("dish", "png");
    writeUploadFile(dir, name, PNG);
    expect(() =>
      fx.database.writeTx((tx) => {
        removeUploadAfterCommit(tx, "dish", dir, name);
        throw new Error("rolled back");
      }),
    ).toThrow("rolled back");
    expect(files()).toEqual([name]);
  });

  test("NFR6.18 only a name of that prefix is deleted: other prefixes, path tricks and null are ignored", () => {
    const logo = newUploadName("logo", "png");
    writeUploadFile(dir, logo, PNG);
    writeFileSync(join(dir, "notes.txt"), "keep");
    fx.database.writeTx((tx) => {
      removeUploadAfterCommit(tx, "dish", dir, logo);
      removeUploadAfterCommit(tx, "dish", dir, "notes.txt");
      removeUploadAfterCommit(tx, "dish", dir, `../dish-${hex("c")}.png`);
      removeUploadAfterCommit(tx, "dish", dir, null);
      removeUploadAfterCommit(tx, "dish", dir, undefined);
      expect(tx.afterCommit).toHaveLength(0);
    });
    expect(files()).toEqual([logo, "notes.txt"].sort());
  });
});

describe("U3 uploads: orphan cleanup", () => {
  test("NFR4.7 purgeOrphans removes unreferenced files and .tmp leftovers of ONE prefix and nothing else", () => {
    const keepDish = `dish-${hex("a")}.png`;
    const orphanDish = `dish-${hex("b")}.jpg`;
    const leftover = `dish-${hex("c")}.webp.tmp`;
    const logo = `logo-${hex("d")}.png`;
    for (const name of [keepDish, orphanDish, leftover, logo, "readme.txt", "dish-short.png"])
      writeFileSync(join(dir, name), "x");
    const removed = purgeOrphans("dish", dir, new Set([keepDish]));
    expect(removed.sort()).toEqual([orphanDish, leftover].sort());
    expect(files()).toEqual([keepDish, logo, "readme.txt", "dish-short.png"].sort());
  });

  test("NFR4.7 purgeOrphans of another prefix leaves the dish files alone, and a missing folder is fine", () => {
    const orphanDish = `dish-${hex("b")}.jpg`;
    const orphanLogo = `logo-${hex("e")}.png`;
    writeFileSync(join(dir, orphanDish), "x");
    writeFileSync(join(dir, orphanLogo), "x");
    expect(purgeOrphans("logo", dir, new Set())).toEqual([orphanLogo]);
    expect(files()).toEqual([orphanDish]);
    expect(purgeOrphans("dish", join(dir, "missing"), new Set())).toEqual([]);
  });
});
