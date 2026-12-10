import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Logger } from "../src/api/logger.ts";
import { CONFIG_VARS, loadConfig } from "../src/config.ts";

const base = { ALLOWED_ORIGINS: "http://localhost:3000" };
const root = resolve(import.meta.dir, "../../..");

describe("U8 config: assistant switch and models", () => {
  test("NFR12.10 defaults: on, deepseek-chat, gemini-2.5-flash", () => {
    expect(loadConfig(base).assistant).toEqual({
      enabled: true,
      deepseekModel: "deepseek-chat",
      googleModel: "gemini-2.5-flash",
    });
  });

  test("NFR12.10 false (any case) turns it off; the model names can be set", () => {
    expect(loadConfig({ ...base, ASSISTANT_ENABLED: "FALSE" }).assistant.enabled).toBe(false);
    const c = loadConfig({ ...base, DEEPSEEK_MODEL: "deepseek-x", GOOGLE_MODEL: "gemini-y" });
    expect(c.assistant.deepseekModel).toBe("deepseek-x");
    expect(c.assistant.googleModel).toBe("gemini-y");
  });

  test("NFR12.10 a bad value names only the variable", () => {
    expect(() => loadConfig({ ...base, ASSISTANT_ENABLED: "maybe" })).toThrow(
      "ASSISTANT_ENABLED must be true or false",
    );
    expect(() => loadConfig({ ...base, DEEPSEEK_MODEL: "bad model!" })).toThrow("DEEPSEEK_MODEL");
  });

  test("NFR7.9 the API keys are never in AppConfig, even when they are in the environment", () => {
    const c = loadConfig({
      ...base,
      DEEPSEEK_API_KEY: "sk-secret-value-1",
      GOOGLE_AI_STUDIO_API_KEY: "g-secret-value-2",
    });
    const text = JSON.stringify(c);
    expect(text).not.toContain("secret-value");
    expect(CONFIG_VARS.map((v) => v.name)).not.toContain("DEEPSEEK_API_KEY");
    expect(CONFIG_VARS.map((v) => v.name)).not.toContain("GOOGLE_AI_STUDIO_API_KEY");
  });

  test("NFR7.9 the three public names are listed as public; the two keys are not, and .env.example has them blank", () => {
    const names = readFileSync(resolve(root, "scripts/public-env.txt"), "utf8")
      .split("\n")
      .map((l) => l.trim());
    for (const n of ["ASSISTANT_ENABLED", "DEEPSEEK_MODEL", "GOOGLE_MODEL"]) expect(names).toContain(n);
    expect(names).not.toContain("DEEPSEEK_API_KEY");
    expect(names).not.toContain("GOOGLE_AI_STUDIO_API_KEY");
    const example = readFileSync(resolve(root, ".env.example"), "utf8").split("\n");
    expect(example).toContain("DEEPSEEK_API_KEY=");
    expect(example).toContain("GOOGLE_AI_STUDIO_API_KEY=");
  });

  test("NFR14.32 the Logger scrubs key values passed to it, in any field", () => {
    const lines: string[] = [];
    const logger = new Logger({ secrets: ["sk-secret-value-1"], sink: (l) => lines.push(l) });
    logger.error("assistant.provider_failed", { detail: "401 for Bearer sk-secret-value-1", apiKey: "x" });
    expect(lines[0]).not.toContain("sk-secret-value-1");
    expect(lines[0]).toContain("[redacted]");
  });
});
