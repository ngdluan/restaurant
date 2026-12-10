import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const NAME = `logo-${"a".repeat(32)}`;

describe("U2 GET /uploads/:file (NFR6.15)", () => {
  test("serves a server-made name publicly with nosniff, long cache and the type of its extension", async () => {
    writeFileSync(join(h.uploadsDir, `${NAME}.png`), new Uint8Array([1, 2, 3]));
    const res = await h.call("GET", `/uploads/${NAME}.png`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("content-security-policy")).toBeNull();
  });

  test("an SVG also carries a sandbox CSP", async () => {
    writeFileSync(join(h.uploadsDir, `${NAME}.svg`), "<svg xmlns='http://www.w3.org/2000/svg'/>");
    const res = await h.call("GET", `/uploads/${NAME}.svg`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/svg+xml");
    expect(res.headers.get("content-security-policy")).toContain("sandbox");
  });

  test("traversal, wrong pattern, other extension and missing file are all 404", async () => {
    mkdirSync(join(h.uploadsDir, "sub"), { recursive: true });
    writeFileSync(join(h.uploadsDir, "secret.txt"), "x");
    const paths = [
      "/uploads/..%2F..%2Fpackage.json",
      "/uploads/%2e%2e%2fsecret.txt",
      "/uploads/secret.txt",
      `/uploads/${NAME}.exe`,
      "/uploads/logo-short.png",
      `/uploads/${"b".repeat(32)}.png`,
      `/uploads/${NAME}.png%00`,
      `/uploads/${NAME}.png`, // well-formed but not on disk
      "/uploads/%E0%A4%A",
    ];
    for (const p of paths) {
      const res = await h.call("GET", p);
      expect(res.status, p).toBe(404);
    }
  });

  test("a request is logged with the route template, never the file name", async () => {
    await h.call("GET", `/uploads/${NAME}.png`);
    const logs = h.logs.join("\n");
    expect(logs).toContain("/uploads/:file");
    expect(logs).not.toContain(NAME);
  });
});

const DISH = `dish-${"c".repeat(32)}`;

describe("U3 GET /uploads/:file for dish images (NFR6.19)", () => {
  test("a well-formed dish-<32hex> name is served for png, jpg and webp with the type of its extension", async () => {
    for (const [ext, mime] of [
      ["png", "image/png"],
      ["jpg", "image/jpeg"],
      ["webp", "image/webp"],
    ] as const) {
      writeFileSync(join(h.uploadsDir, `${DISH}.${ext}`), new Uint8Array([1, 2, 3]));
      const res = await h.call("GET", `/uploads/${DISH}.${ext}`);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe(mime);
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("cache-control")).toContain("immutable");
      expect(res.headers.get("content-security-policy")).toBeNull(); // only svg gets the sandbox CSP
    }
  });

  test("dish-<hex>.svg is 404 even when the file exists; logo-<hex>.svg is still served", async () => {
    writeFileSync(join(h.uploadsDir, `${DISH}.svg`), "<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect((await h.call("GET", `/uploads/${DISH}.svg`)).status).toBe(404);
    writeFileSync(join(h.uploadsDir, `${NAME}.svg`), "<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect((await h.call("GET", `/uploads/${NAME}.svg`)).status).toBe(200);
  });

  test("dish names with 31 or 33 hex characters, traversal and unknown prefixes are 404", async () => {
    for (const hex of ["c".repeat(31), "c".repeat(33)])
      writeFileSync(join(h.uploadsDir, `dish-${hex}.png`), new Uint8Array([1]));
    writeFileSync(join(h.uploadsDir, `menu-${"c".repeat(32)}.png`), new Uint8Array([1]));
    const paths = [
      `/uploads/dish-${"c".repeat(31)}.png`,
      `/uploads/dish-${"c".repeat(33)}.png`,
      `/uploads/menu-${"c".repeat(32)}.png`,
      `/uploads/..%2f${DISH}.png`,
      `/uploads/${DISH}.png/..%2f${DISH}.png`,
    ];
    for (const p of paths) expect((await h.call("GET", p)).status, p).toBe(404);
  });
});

describe("U3 parseUploadName", () => {
  test("maps a name to its prefix key and extension, and refuses what the server never writes", async () => {
    const { parseUploadName } = await import("../src/api/uploads.ts");
    expect(parseUploadName(`${NAME}.svg`)).toEqual({ prefixKey: "logo", ext: "svg" });
    expect(parseUploadName(`${DISH}.webp`)).toEqual({ prefixKey: "dish", ext: "webp" });
    for (const bad of [
      `${DISH}.svg`,
      `${DISH}.gif`,
      `${DISH}.PNG`,
      "dish-.png",
      `x${DISH}.png`,
      `${DISH}.png.tmp`,
    ])
      expect(parseUploadName(bad), bad).toBeNull();
  });
});
