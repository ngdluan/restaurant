import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONFIG_VARS, loadConfig } from "../src/config.ts";

const base = { ALLOWED_ORIGINS: "http://localhost:3000" };
const root = resolve(import.meta.dir, "../../..");

describe("U7 config: RECOMMENDATIONS_ENABLED", () => {
  test("NFR12.3 defaults to on when missing or blank", () => {
    expect(loadConfig(base).recommendationsEnabled).toBe(true);
    expect(loadConfig({ ...base, RECOMMENDATIONS_ENABLED: "  " }).recommendationsEnabled).toBe(true);
  });

  test("NFR12.3 false (any case) turns it off, true keeps it on", () => {
    expect(loadConfig({ ...base, RECOMMENDATIONS_ENABLED: "false" }).recommendationsEnabled).toBe(false);
    expect(loadConfig({ ...base, RECOMMENDATIONS_ENABLED: "FALSE" }).recommendationsEnabled).toBe(false);
    expect(loadConfig({ ...base, RECOMMENDATIONS_ENABLED: "true" }).recommendationsEnabled).toBe(true);
  });

  test("NFR6.38 another value is refused and only the variable name is reported", () => {
    expect(() => loadConfig({ ...base, RECOMMENDATIONS_ENABLED: "maybe" })).toThrow(
      "RECOMMENDATIONS_ENABLED must be true or false",
    );
  });

  test("NFR7.8 the variable is optional, public and listed in .env.example without a secret value", () => {
    expect(CONFIG_VARS.find((v) => v.name === "RECOMMENDATIONS_ENABLED")?.required).toBe(false);
    const names = readFileSync(resolve(root, "scripts/public-env.txt"), "utf8")
      .split("\n")
      .map((l) => l.trim());
    expect(names).toContain("RECOMMENDATIONS_ENABLED");
    expect(readFileSync(resolve(root, ".env.example"), "utf8")).toContain("RECOMMENDATIONS_ENABLED=true");
  });
});
