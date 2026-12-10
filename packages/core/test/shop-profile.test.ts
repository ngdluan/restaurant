import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DomainError, LOGO_MAX_BYTES } from "@app/contracts";
import {
  cleanupLogo,
  clearLogo,
  getShop,
  prepareLogo,
  purgeOrphanLogos,
  resetMissingLogoWarnings,
  setLogo,
  sniffImage,
  updateShop,
} from "../src/shop-profile/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
let uploads: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  uploads = mkdtempSync(join(tmpdir(), "u2-uploads-"));
  resetMissingLogoWarnings();
});
afterEach(() => {
  fx.database.close();
  rmSync(uploads, { recursive: true, force: true });
});

// ---- sample bytes, built in the test (no real images) ----
const bytes = (...n: number[]) => new Uint8Array(n);
const pad = (head: Uint8Array, total = 64) => {
  const out = new Uint8Array(total);
  out.set(head);
  return out;
};
const PNG = pad(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a));
const JPEG = pad(bytes(0xff, 0xd8, 0xff, 0xe0));
const WEBP = pad(bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50));
const text = (s: string) => new TextEncoder().encode(s);
const SVG = text(
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>',
);
const EXE = pad(bytes(0x4d, 0x5a, 0x90, 0x00)); // "MZ": a program renamed to .png must not pass

const files = () => readdirSync(uploads).sort();
const logoCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return { code: e.code, fields: e.details?.fields };
    throw e;
  }
  return null;
};

function store(data: Uint8Array) {
  const prepared = prepareLogo(data, uploads);
  const result = fx.database.writeTx((tx) => setLogo(tx, prepared));
  return { prepared, ...result };
}

describe("U2 ShopProfile writes and logo files", () => {
  test("BR12.2 NFR6.14 each allowed format is recognised from its content", () => {
    expect(sniffImage(PNG)).toEqual({ mime: "image/png", ext: "png" });
    expect(sniffImage(JPEG)).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(sniffImage(WEBP)).toEqual({ mime: "image/webp", ext: "webp" });
    expect(sniffImage(SVG)).toEqual({ mime: "image/svg+xml", ext: "svg" });
    expect(sniffImage(text('﻿<?xml version="1.0"?>\n<!-- logo -->\n<!DOCTYPE svg>\n<svg/>'))?.ext).toBe("svg");
    expect(sniffImage(text("<SVG viewBox='0 0 1 1'></SVG>"))?.ext).toBe("svg");
  });

  test("BR12.2 a program renamed to .png, text, HTML, an SVG with an entity DOCTYPE and an empty file are all refused", () => {
    expect(sniffImage(EXE)).toBeNull();
    expect(sniffImage(text("just text"))).toBeNull();
    expect(sniffImage(text("<html><svg/></html>"))).toBeNull();
    expect(sniffImage(text('<!DOCTYPE svg [<!ENTITY x "y">]><svg/>'))).toBeNull();
    expect(sniffImage(text("<svgfoo/>"))).toBeNull();
    expect(sniffImage(new Uint8Array(0))).toBeNull();
    expect(logoCode(() => prepareLogo(EXE, uploads))).toEqual({
      code: "VALIDATION_FAILED",
      fields: { logo: "Logo must be a JPEG, PNG, WebP or SVG image up to 2 MB" },
    });
    expect(files()).toEqual([]); // nothing was written for a refused file
  });

  test("AC1.2.3 BR12.2 a 3 MB file is refused; exactly 2 MB is accepted", () => {
    const big = pad(PNG, 3 * 1024 * 1024);
    expect(logoCode(() => prepareLogo(big, uploads))?.code).toBe("VALIDATION_FAILED");
    const edge = pad(PNG, LOGO_MAX_BYTES);
    expect(logoCode(() => prepareLogo(edge, uploads))).toBeNull();
    expect(files()).toHaveLength(1);
  });

  test("BR12.3 the file gets a random server-made name; the shop reads /uploads/<name>?v=1", () => {
    const { prepared, logoVersion } = store(PNG);
    expect(prepared.fileName).toMatch(/^logo-[0-9a-f]{32}\.png$/);
    expect(logoVersion).toBe(1);
    expect(files()).toEqual([prepared.fileName]); // the .tmp was renamed away
    const shop = getShop(fx.database.db, { uploadsDir: uploads });
    expect(shop.logoUrl).toBe(`/uploads/${prepared.fileName}?v=1`);
  });

  test("BR12.3 replacing the logo bumps the version and removes the old file only after the commit", () => {
    const first = store(PNG);
    const next = prepareLogo(SVG, uploads);
    fx.database.writeTx((tx) => {
      setLogo(tx, next);
      expect(existsSync(join(uploads, first.prepared.fileName))).toBe(true); // still there inside the tx
    });
    expect(files()).toEqual([next.fileName]);
    expect(getShop(fx.database.db, { uploadsDir: uploads }).logoUrl).toBe(`/uploads/${next.fileName}?v=2`);
  });

  test("NFR4.4 a failure after prepare keeps the old logo and cleanup removes the new file", () => {
    const first = store(PNG);
    const next = prepareLogo(JPEG, uploads);
    expect(() =>
      fx.database.writeTx((tx) => {
        setLogo(tx, next);
        throw new Error("write failed");
      }),
    ).toThrow("write failed");
    cleanupLogo(next);
    expect(files()).toEqual([first.prepared.fileName]);
    expect(getShop(fx.database.db, { uploadsDir: uploads }).logoUrl).toBe(
      `/uploads/${first.prepared.fileName}?v=1`,
    );
  });

  test("BR12.7 removing the logo clears the row and the file; removing again is a quiet no-op", () => {
    store(WEBP);
    const cleared = fx.database.writeTx((tx) => clearLogo(tx, uploads));
    expect(cleared).toEqual({ logoVersion: 2, changed: true });
    expect(files()).toEqual([]);
    expect(getShop(fx.database.db, { uploadsDir: uploads }).logoUrl).toBeNull();
    expect(fx.database.writeTx((tx) => clearLogo(tx, uploads))).toEqual({ logoVersion: 2, changed: false });
  });

  test("BR12.1 PUT replaces the four fields, trims, clears an empty phone or address and reports changed field names", () => {
    const res = fx.database.writeTx((tx) =>
      updateShop(tx, {
        name: "  Test Restaurant ",
        phone: "+84 (28) 123-4567",
        address: "",
        primaryColor: "#112233",
      }),
    );
    expect(res.changed.sort()).toEqual(["name", "phone", "primaryColor"]);
    expect(getShop(fx.database.db)).toMatchObject({
      name: "Test Restaurant",
      phone: "+84 (28) 123-4567",
      address: null,
      primaryColor: "#112233",
    });
    fx.database.writeTx((tx) =>
      updateShop(tx, { name: "Test Restaurant", phone: "", address: "", primaryColor: "#112233" }),
    );
    expect(getShop(fx.database.db).phone).toBeNull();
  });

  test("BR12.1 AC1.2.2 invalid fields are 400 with one message per field and nothing is saved", () => {
    const before = getShop(fx.database.db);
    const outcome = logoCode(() =>
      fx.database.writeTx((tx) =>
        updateShop(tx, { name: "   ", phone: "call me!", address: "x".repeat(201), primaryColor: "#12345" }),
      ),
    );
    expect(outcome?.code).toBe("VALIDATION_FAILED");
    expect(Object.keys(outcome?.fields as object).sort()).toEqual([
      "address",
      "name",
      "phone",
      "primaryColor",
    ]);
    expect(getShop(fx.database.db)).toEqual(before);
  });

  test("NFR6.14 an SVG with a <script> is still a valid SVG (it is only ever served through <img> with a sandbox CSP)", () => {
    const svg = text('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(sniffImage(svg)?.mime).toBe("image/svg+xml");
  });

  test("NFR8.6 purgeOrphanLogos removes unreferenced logo-* files and .tmp leftovers and nothing with another prefix", () => {
    const keep = store(PNG).prepared.fileName;
    const orphan = `logo-${"a".repeat(32)}.png`;
    const leftover = `logo-${"b".repeat(32)}.jpg.tmp`;
    const dish = `dish-${"c".repeat(32)}.png`; // another block's file
    for (const name of [orphan, leftover, dish, "notes.txt"]) writeFileSync(join(uploads, name), "x");
    const removed = purgeOrphanLogos(fx.database.db, uploads);
    expect(removed.sort()).toEqual([leftover, orphan].sort());
    expect(files()).toEqual([dish, keep, "notes.txt"].sort());
    expect(purgeOrphanLogos(fx.database.db, join(uploads, "missing"))).toEqual([]);
  });

  test("BR12.5 NFR8.6 a logoPath whose file is gone reads as no logo, with one warning per start", () => {
    const { prepared } = store(PNG);
    rmSync(join(uploads, prepared.fileName));
    const warnings: string[] = [];
    const read = () => getShop(fx.database.db, { uploadsDir: uploads, warn: (m) => warnings.push(m) });
    expect(read().logoUrl).toBeNull();
    expect(read().logoUrl).toBeNull();
    expect(warnings).toHaveLength(1);
  });
});
