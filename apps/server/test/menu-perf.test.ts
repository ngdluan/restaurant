// U3 performance checks on a temp database and a temp uploads folder (fake data): GET /menu with 200 dishes
// (NFR2.10, p95 <= 300 ms), a 5 MB image upload (NFR2.12, <= 3 s) and a 5 MB image download (NFR2.13, <= 200 ms).
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DISH_IMAGE_MAX_BYTES } from "@app/contracts";
import { makePng } from "../../../packages/core/test/image-fixtures.ts";
import { percentile } from "../../../scripts/latency-report.ts";
import { seedLargeMenu } from "../../../scripts/seed-large-menu.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness({ logLevel: "error" });
});
afterEach(() => h.close());

const timed = async <T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> => {
  const start = performance.now();
  const value = await fn();
  return { ms: performance.now() - start, value };
};

describe("U3 performance (NFR2.10, NFR2.12, NFR2.13)", () => {
  test("NFR2.10 NFR8.7 GET /menu with 200 dishes (each up to 30 ingredients) has p95 <= 300 ms and the whole menu in the body", async () => {
    const report = seedLargeMenu(h.fx.database);
    expect(report.dishesCreated).toBe(200);
    const manager = await h.login("manager");
    const durations: number[] = [];
    let dishCount = 0;
    for (let i = 0; i < 40; i++) {
      const { ms, value } = await timed(() => h.call("GET", "/api/menu", { cookie: manager }));
      durations.push(ms);
      expect(value.status).toBe(200);
      if (i === 0) {
        const body = (await value.json()) as { dishes: { ingredients: string[] }[] };
        dishCount = body.dishes.length;
        expect(Math.max(...body.dishes.map((d) => d.ingredients.length))).toBe(30);
      } else await value.arrayBuffer();
    }
    expect(dishCount).toBe(206); // 200 large-menu dishes + the 6 fixture dishes
    expect(percentile(durations, 95)).toBeLessThanOrEqual(300);
  });

  test("NFR2.12 NFR2.13 a ~4 MB photo uploads (decoded and made into 3 WebP copies) in <= 3 s and the file downloads in <= 200 ms", async () => {
    const manager = await h.login("manager");
    // The upload is re-encoded, so the test sends a real photo-sized PNG (about 4 MB, under the 5 MB limit).
    const bytes = makePng(1400, 1000, true);
    expect(bytes.byteLength).toBeGreaterThan(3 * 1024 * 1024);
    expect(bytes.byteLength).toBeLessThanOrEqual(DISH_IMAGE_MAX_BYTES);
    const dishId = h.fx.dishes[0]?.id ?? "";

    const up = await timed(() =>
      h.api.handle(
        new Request(`http://localhost:3000/api/admin/dishes/${dishId}/image`, {
          method: "PUT",
          headers: { Origin: ORIGIN, Cookie: manager },
          body: bytes,
        }),
      ),
    );
    expect(up.value.status).toBe(200);
    expect(up.ms).toBeLessThanOrEqual(3000);
    const { imageUrl } = (await up.value.json()) as { imageUrl: string };

    const down = await timed(async () => {
      const res = await h.call("GET", imageUrl);
      return { res, body: new Uint8Array(await res.arrayBuffer()) };
    });
    expect(down.value.res.status).toBe(200);
    expect(down.value.res.headers.get("content-type")).toBe("image/webp");
    expect(down.value.body.byteLength).toBeGreaterThan(0);
    expect(down.value.body.byteLength).toBeLessThan(bytes.byteLength);
    expect(down.ms).toBeLessThanOrEqual(200);
  });
});
