import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanSecrets } from "../scan-secrets.ts";

const SECRET = "fake-secret-value-123456";
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "scan-secrets-"));
  mkdirSync(join(root, "dist"));
  writeFileSync(
    join(root, ".env"),
    `API_KEY=${SECRET}\nPUBLIC_BASE_URL=https://demo.example.test\nSHORT=abc\n`,
  );
  writeFileSync(join(root, "public-env.txt"), "PUBLIC_BASE_URL\n");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const scan = (env: Record<string, string>, files: Record<string, string>, staged: string[] = []) => {
  for (const [name, content] of Object.entries(files)) writeFileSync(join(root, name), content);
  return scanSecrets({
    root,
    env,
    envFile: join(root, ".env"),
    publicFile: join(root, "public-env.txt"),
    buildDirs: [join(root, "dist")],
    files: [],
    staged,
  });
};

describe("scan-secrets", () => {
  test("finds a secret value in a fake build", () => {
    const result = scan({ API_KEY: SECRET }, { "dist/app.js": `const k = "${SECRET}";` });
    expect(result.ok).toBe(false);
    expect(result.findings).toEqual([{ file: "dist/app.js", name: "API_KEY" }]);
  });

  test("ignores public variables", () => {
    const result = scan(
      { API_KEY: SECRET, PUBLIC_BASE_URL: "https://demo.example.test" },
      { "dist/app.js": "https://demo.example.test" },
    );
    expect(result.ok).toBe(true);
  });

  test("ignores values shorter than 8 characters", () => {
    expect(scan({ SHORT: "abc" }, { "dist/app.js": "abc abc abc" }).ok).toBe(true);
  });

  test("fails when .env is staged", () => {
    const result = scan({ API_KEY: SECRET }, { "dist/app.js": "clean" }, [".env", "src/a.ts"]);
    expect(result.ok).toBe(false);
    expect(result.stagedEnv).toEqual([".env"]);
    expect(scan({ API_KEY: SECRET }, {}, [".env.example"]).ok).toBe(true);
  });

  test("never includes the secret value in its result", () => {
    const result = scan({ API_KEY: SECRET }, { "dist/app.js": SECRET }, [".env"]);
    expect(JSON.stringify(result)).not.toContain(SECRET);
  });
});
