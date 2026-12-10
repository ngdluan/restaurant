// The server serves the built web app (SSR + /assets) and the API on one port (spike S1).
// Skipped when apps/web has not been built yet (`bun run build` creates apps/web/dist).
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createFixture } from "../../../../packages/core/test/fixtures.ts";
import { loadConfig } from "../../src/config.ts";
import { startServer } from "../../src/server.ts";

const webDist = resolve(import.meta.dir, "../../../web/dist");
const built = existsSync(resolve(webDist, "server/server.js"));

let stop: (() => Promise<void>) | null = null;
afterEach(async () => {
  await stop?.();
  stop = null;
});

describe.skipIf(!built)("web app served by apps/server", () => {
  test("SSR page, static asset and API share one port; unknown API paths do not fall into SSR", async () => {
    const fx = await createFixture();
    const started = await startServer({
      config: loadConfig({ ALLOWED_ORIGINS: "http://localhost:3000" }),
      database: fx.database,
      webDist,
      port: 0,
    });
    stop = started.stop;
    const base = `http://127.0.0.1:${started.server.port}`;

    const page = await fetch(`${base}/`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    const html = await page.text();
    expect(html).toContain("Sign in");
    expect(page.headers.get("x-content-type-options")).toBe("nosniff");

    const css = /href="(\/assets\/[^"]+\.css)"/.exec(html)?.[1];
    expect(css).toBeDefined();
    const asset = await fetch(`${base}${css}`);
    expect(asset.status).toBe(200);

    expect((await fetch(`${base}/api/health`)).status).toBe(200);
    const missing = await fetch(`${base}/api/nope`);
    expect(missing.status).toBe(404);
    expect(missing.headers.get("content-type")).toContain("application/json");
  });
});
