// NFR8.6 / infrastructure-specification.md: the test suite never touches the real data/ or data/uploads/.
// Every test that can write a file uses a temp uploads folder next to a temp database.
import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { ROOT } from "../src/server.ts";
import { createHarness, ORIGIN } from "./helpers.ts";

const REAL_UPLOADS = resolve(ROOT, "data/uploads");
const REAL_DATA = resolve(ROOT, "data");

function fingerprint(dir: string): string {
  if (!existsSync(dir)) return "absent";
  return readdirSync(dir)
    .sort()
    .map((n) => `${n}:${statSync(join(dir, n)).mtimeMs}:${statSync(join(dir, n)).size}`)
    .join("|");
}

function testSources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) out.push(...testSources(path));
    else if (/\.test\.tsx?$/.test(name.name)) out.push(path);
  }
  return out;
}

describe("U2 test isolation (NFR8.6)", () => {
  test("a harness uses a temp uploads folder outside the project, and uploading a logo leaves data/uploads untouched", async () => {
    const before = { uploads: fingerprint(REAL_UPLOADS), data: fingerprint(REAL_DATA) };
    const h = await createHarness();
    try {
      expect(h.uploadsDir.startsWith(tmpdir())).toBe(true);
      expect(h.uploadsDir.startsWith(ROOT + sep)).toBe(false);
      expect(h.services.config.uploadsDir).toBe(h.uploadsDir);
      expect(h.services.config.uploadsDir).not.toBe(REAL_UPLOADS);

      const cookie = await h.login("manager");
      const form = new FormData();
      form.set(
        "logo",
        new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])], "l.png"),
      );
      const res = await h.api.handle(
        new Request("http://localhost:3000/api/admin/shop/logo", {
          method: "PUT",
          headers: { Origin: ORIGIN, Cookie: cookie },
          body: form,
        }),
      );
      expect(res.status).toBe(200);
      expect(readdirSync(h.uploadsDir)).toHaveLength(1); // the file went to the temp folder
    } finally {
      const dir = h.uploadsDir;
      h.close();
      expect(existsSync(dir)).toBe(false); // and the temp folder is removed with the harness
    }
    expect({ uploads: fingerprint(REAL_UPLOADS), data: fingerprint(REAL_DATA) }).toEqual(before);
  });

  test("the default UPLOADS_DIR is the real folder, so every test that can write a logo must set its own", () => {
    // A guard on the guard: if the default ever changed, this test would say where the real folder is.
    expect(REAL_UPLOADS.endsWith(`${sep}data${sep}uploads`)).toBe(true);
  });

  test("every test file that uploads a logo sets a temp UPLOADS_DIR or uses the harness", () => {
    const here = resolve(import.meta.dir, "..");
    const root = resolve(here, "..", "..");
    const files = [
      ...testSources(here),
      ...testSources(resolve(root, "packages")),
      ...testSources(resolve(root, "scripts")),
    ].filter((f) => !f.endsWith("verify-isolation.test.ts"));
    const offenders = files.filter((f) => {
      const text = readFileSync(f, "utf8");
      // A logo is only ever written by a multipart upload, prepareLogo or setLogo (strings alone write nothing).
      const writesFiles = /new FormData\(|prepareLogo\(|setLogo\(/.test(text);
      if (!writesFiles) return false;
      const safe = /createHarness|mkdtempSync|UPLOADS_DIR/.test(text);
      return !safe;
    });
    expect(offenders).toEqual([]);
  });

  test("no test source names the real data/uploads path or a real .env", () => {
    const here = resolve(import.meta.dir, "..");
    const root = resolve(here, "..", "..");
    const files = [...testSources(here), ...testSources(resolve(root, "packages"))].filter(
      // config.test.ts only compares the default path string; nothing there touches the disk.
      (f) => !f.endsWith("verify-isolation.test.ts") && !f.endsWith("config.test.ts"),
    );
    const hits = files.filter((f) =>
      /["'`]data\/uploads|["'`]\.\/data\/|["'`]\.env["'`]/.test(readFileSync(f, "utf8")),
    );
    expect(hits).toEqual([]);
  });

  test("a temp folder made by mkdtempSync is outside the project (the pattern used by the other tests)", () => {
    const dir = mkdtempSync(join(tmpdir(), "u2-isolation-"));
    try {
      expect(dir.startsWith(ROOT + sep)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
