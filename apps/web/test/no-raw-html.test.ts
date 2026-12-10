import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// NFR6.21: text a Manager types (dish, category and ingredient names, descriptions, units) is shown by React as text.
// No screen may turn it into markup, so the raw-HTML escape hatches are absent from the whole web source.
const SRC = join(import.meta.dir, "..", "src");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const FORBIDDEN: [string, RegExp][] = [
  ["dangerouslySetInnerHTML", /dangerouslySetInnerHTML/],
  ["innerHTML assignment", /\.innerHTML\s*=/],
  ["outerHTML assignment", /\.outerHTML\s*=/],
  ["insertAdjacentHTML", /insertAdjacentHTML\s*\(/],
  ["document.write", /document\.write\s*\(/],
];

describe("U3 no raw HTML in the web source (NFR6.21)", () => {
  const files = sources(SRC).filter((f) => !f.endsWith("routeTree.gen.ts"));

  test("the scan really covers the screens (it would otherwise pass on an empty list)", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files.some((f) => f.endsWith("dish-card.tsx"))).toBe(true);
    expect(files.some((f) => f.endsWith("menu-admin-view.tsx"))).toBe(true);
  });

  test("U6 the checkout screen files are part of the scan: dish names and notes there are shown as text", () => {
    for (const name of ["CheckoutView.tsx", "CheckoutItemsTable.tsx", "UnservedChoices.tsx", "checkout.ts"])
      expect(
        files.some((f) => f.endsWith(`/${name}`)),
        name,
      ).toBe(true);
  });

  for (const [label, pattern] of FORBIDDEN) {
    test(`no ${label}`, () => {
      const hits = files.filter((f) => pattern.test(readFileSync(f, "utf8")));
      expect(hits).toEqual([]);
    });
  }

  test("an image only ever gets its src from the dish's own imageUrl or a local blob preview", () => {
    const dishFiles = files.filter((f) =>
      /(dish-card|dish-form-view|menu-admin-view|dish-carousel|image-drawer|image-field|ingredient-grid)\.tsx$/.test(
        f,
      ),
    );
    const srcs = dishFiles.flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/<img[^>]*?\bsrc=\{([^}]+)\}/gs)].map(
        (m) => `${f.split("/").pop()}: ${m[1]}`,
      ),
    );
    expect(srcs.length).toBeGreaterThanOrEqual(6);
    for (const s of srcs) expect(s).toMatch(/imageUrl|previewUrl|shown|item\.url/);
  });
});
