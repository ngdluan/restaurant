import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONFIG_VARS, loadConfig } from "../src/config.ts";

const base = { ALLOWED_ORIGINS: "http://localhost:3000" };

describe("U2 config: UPLOADS_DIR", () => {
  test("NFR6.14 defaults to data/uploads", () => {
    expect(loadConfig(base).uploadsDir).toBe("data/uploads");
    expect(loadConfig({ ...base, UPLOADS_DIR: "  " }).uploadsDir).toBe("data/uploads");
  });

  test("NFR8.6 can be overridden", () => {
    expect(loadConfig({ ...base, UPLOADS_DIR: "somewhere/else" }).uploadsDir).toBe("somewhere/else");
  });

  test("NFR7.1 UPLOADS_DIR is declared as a public variable and is optional", () => {
    const spec = CONFIG_VARS.find((v) => v.name === "UPLOADS_DIR");
    expect(spec?.required).toBe(false);
    const publicNames = readFileSync(resolve(import.meta.dir, "../../../scripts/public-env.txt"), "utf8")
      .split("\n")
      .map((l) => l.trim());
    expect(publicNames).toContain("UPLOADS_DIR");
    expect(readFileSync(resolve(import.meta.dir, "../../../.env.example"), "utf8")).toContain("UPLOADS_DIR=");
  });

  test("NFR14.3 a missing required variable is still reported by name only", () => {
    expect(() => loadConfig({})).toThrow("ALLOWED_ORIGINS is not set");
  });
});
