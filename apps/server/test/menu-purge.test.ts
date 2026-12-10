import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { createFixture } from "../../../packages/core/test/fixtures.ts";
import { Logger } from "../src/api/logger.ts";
import { loadConfig } from "../src/config.ts";
import { startServer } from "../src/server.ts";

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop() ?? "", { recursive: true, force: true });
});

describe("U3 start-up purge of orphan uploads (NFR3.x)", () => {
  test("dish-* and logo-* files nothing references are removed, referenced ones stay, each prefix is logged", async () => {
    const fx = await createFixture();
    const uploadsDir = mkdtempSync(join(tmpdir(), "u3-purge-"));
    dirs.push(uploadsDir);
    const kept = `dish-${"a".repeat(32)}.png`;
    const orphanDish = `dish-${"b".repeat(32)}.png`;
    const orphanTmp = `${orphanDish}.tmp`;
    const orphanLogo = `logo-${"c".repeat(32)}.png`;
    const foreign = "notes.txt";
    for (const name of [kept, orphanDish, orphanTmp, orphanLogo, foreign])
      writeFileSync(join(uploadsDir, name), new Uint8Array([1]));
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.dish)
        .set({ imagePath: kept })
        .where(eq(schema.dish.dishId, fx.dishes[0]?.id ?? ""))
        .run(),
    );
    const lines: string[] = [];
    const logger = new Logger({ level: "info", sink: (l) => lines.push(l), secrets: [] });
    const started = await startServer({
      config: loadConfig({
        ALLOWED_ORIGINS: "http://localhost:3000",
        UPLOADS_DIR: uploadsDir,
        LOG_LEVEL: "info",
      }),
      database: fx.database,
      webDist: null,
      port: 0,
      uploadsPaired: true,
      services: { clock: fx.clock, logger },
    });
    try {
      expect(existsSync(join(uploadsDir, kept))).toBe(true);
      expect(existsSync(join(uploadsDir, foreign))).toBe(true);
      for (const gone of [orphanDish, orphanTmp, orphanLogo])
        expect(existsSync(join(uploadsDir, gone))).toBe(false);
      const purged = lines
        .filter((l) => l.includes("uploads.purged"))
        .map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(purged).toEqual([
        expect.objectContaining({ prefix: "logo", count: 1 }),
        expect.objectContaining({ prefix: "dish", count: 2 }),
      ]);
    } finally {
      await started.stop();
    }
  });
});
