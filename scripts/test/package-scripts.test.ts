import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { ROOT } from "../lib/env.ts";

const pkg = (await Bun.file(resolve(ROOT, "package.json")).json()) as { scripts: Record<string, string> };
const scripts = pkg.scripts;

describe("root package scripts", () => {
  test("dev runs scripts/dev.ts and loads .env (FR1.1, FR1.4)", () => {
    expect(scripts.dev).toContain("scripts/dev.ts");
    expect(scripts.dev).toContain("--env-file=.env");
  });

  test("build migrates before building the web app (FR2.1)", () => {
    const build = scripts.build ?? "";
    const migrate = build.indexOf("scripts/db-migrate.ts");
    const turbo = build.indexOf("turbo run build");
    expect(migrate).toBeGreaterThanOrEqual(0);
    expect(turbo).toBeGreaterThan(migrate);
    expect(build).toContain("&&");
  });

  test("start loads .env, runs the server and never migrates (FR3.1, FR3.2)", () => {
    expect(scripts.start).toContain("--env-file=.env");
    expect(scripts.start).toContain("apps/server/src/main.ts");
    expect(scripts.start).not.toContain("migrate");
  });

  test("verify does not call the migrating build (NFR1, NFR4)", () => {
    expect(scripts.verify).not.toMatch(/bun run build(?!:)/);
    expect(scripts.verify).toContain("build:web");
    expect(scripts["build:web"]).toBe("turbo run build");
  });

  test("db:migrate and demo are unchanged (FR2.4)", () => {
    expect(scripts["db:migrate"]).toBe("bun scripts/db-migrate.ts");
    expect(scripts.demo).toBe("bun scripts/demo.ts");
  });
});
