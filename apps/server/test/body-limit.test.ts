import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DISH_IMAGE_BODY_BYTES,
  DISH_IMAGE_SIZE_MESSAGE,
  HARD_BODY_CAP,
  LOGO_BODY_BYTES,
  MAX_BODY_BYTES,
} from "@app/contracts";
import { loadConfig } from "../src/config.ts";
import { startServer } from "../src/server.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
let uploads: string;
beforeEach(async () => {
  h = await createHarness();
  uploads = mkdtempSync(join(tmpdir(), "u2-body-"));
});
afterEach(() => {
  h.close();
  rmSync(uploads, { recursive: true, force: true });
});

/** A chunked request body (no Content-Length) that records how many bytes the server pulled from it. */
function chunkedBody(totalBytes: number, chunk = 16 * 1024) {
  const state = { pulled: 0, cancelled: false };
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const left = totalBytes - state.pulled;
      if (left <= 0) return controller.close();
      const size = Math.min(chunk, left);
      state.pulled += size;
      controller.enqueue(new Uint8Array(size).fill(32)); // spaces: valid JSON whitespace
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { stream, state };
}

function post(
  path: string,
  body: BodyInit,
  headers: Record<string, string> = {},
  duplex = false,
  method = "POST",
) {
  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers: { Origin: "http://localhost:3000", "Content-Type": "application/json", ...headers },
    body,
  };
  if (duplex) init.duplex = "half";
  return h.api.handle(new Request(`http://localhost:3000${path}`, init));
}

describe("U2 per-route body limit (NFR6.7, NFR6.16)", () => {
  test("AC1.2.3 NFR6.7 64 KB passes, 64 KB + 1 byte is 413 with the error envelope", async () => {
    const ok = await post("/api/auth/login", " ".repeat(MAX_BODY_BYTES));
    expect(ok.status).toBe(400); // read in full, then rejected as an empty login: not a size error
    const big = await post("/api/auth/login", " ".repeat(MAX_BODY_BYTES + 1));
    expect(big.status).toBe(413);
    expect(((await big.json()) as { code: string }).code).toBe("PAYLOAD_TOO_LARGE");
  });

  test("NFR6.16 a chunked body without Content-Length is cut at the limit and the stream is cancelled", async () => {
    // Also answers the NFR Design open question: Elysia (parse: "none") leaves request.body to readLimited.
    const { stream, state } = chunkedBody(3 * 1024 * 1024);
    const res = await post("/api/auth/login", stream, {}, true);
    expect(res.status).toBe(413);
    expect(state.cancelled).toBe(true);
    expect(state.pulled).toBeLessThanOrEqual(MAX_BODY_BYTES + 64 * 1024); // never the 3 MB that was offered
  });

  test("NFR6.16 a body of exactly the limit is read from a chunked stream", async () => {
    const { stream, state } = chunkedBody(MAX_BODY_BYTES);
    const res = await post("/api/auth/login", stream, {}, true);
    expect(res.status).toBe(400);
    expect(state.pulled).toBe(MAX_BODY_BYTES);
  });

  test("AC1.2.3 the logo route reports an oversize body as 400 on fields.logo, never 413", async () => {
    const res = await post(
      "/api/admin/shop/logo",
      "x",
      { "Content-Length": String(LOGO_BODY_BYTES + 1), "Content-Type": "multipart/form-data; boundary=b" },
      false,
      "PUT",
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string; details: { fields: { logo: string } } };
    expect(body.code).toBe("VALIDATION_FAILED");
    expect(body.details.fields.logo).toContain("2 MB");
  });

  test("AC1.4.3 NFR6.20 table: the dish image route answers 400 on fields.image above its limit; other routes stay 413", async () => {
    const dishPath = "/api/admin/dishes/D1/image";
    const cases: { path: string; method: string; length: number; status: number }[] = [
      { path: dishPath, method: "PUT", length: DISH_IMAGE_BODY_BYTES + 1, status: 400 },
      { path: dishPath, method: "PUT", length: HARD_BODY_CAP, status: 400 }, // still inside Bun's cap: our envelope
      { path: "/api/admin/dishes", method: "POST", length: MAX_BODY_BYTES + 1024, status: 413 },
      { path: "/api/auth/login", method: "POST", length: MAX_BODY_BYTES + 1, status: 413 },
    ];
    for (const c of cases) {
      const res = await post(
        c.path,
        "x",
        { "Content-Length": String(c.length), "Content-Type": "application/octet-stream" },
        false,
        c.method,
      );
      expect(res.status).toBe(c.status);
      const body = (await res.json()) as { code: string; details?: { fields?: { image?: string } } };
      if (c.status === 400) {
        expect(body.code).toBe("VALIDATION_FAILED");
        expect(body.details?.fields?.image).toBe(DISH_IMAGE_SIZE_MESSAGE);
      } else expect(body.code).toBe("PAYLOAD_TOO_LARGE");
    }
  });

  test("NFR6.20 the real server: 6 MB + 1 byte on the image route is Bun's bare 413; the 4 MB-era cap is gone", async () => {
    const config = loadConfig({
      ALLOWED_ORIGINS: "http://localhost:3000",
      LOG_LEVEL: "error",
      UPLOADS_DIR: uploads,
    });
    const running = await startServer({
      config,
      database: h.fx.database,
      webDist: null,
      port: 0,
      services: { clock: h.fx.clock },
    });
    try {
      expect(HARD_BODY_CAP).toBe(6 * 1024 * 1024);
      const url = `http://127.0.0.1:${running.server.port}/api/admin/dishes/D1/image`;
      const headers = { Origin: "http://localhost:3000" };
      const over = await fetch(url, { method: "PUT", headers, body: new Uint8Array(HARD_BODY_CAP + 1) });
      expect(over.status).toBe(413);
      expect(await over.text()).not.toContain("PAYLOAD_TOO_LARGE");
      // 5 MB + 64 KB + 1 reaches ApiLayer (under Bun's cap) and gets the field error, not a bare 413.
      const mid = await fetch(url, {
        method: "PUT",
        headers,
        body: new Uint8Array(DISH_IMAGE_BODY_BYTES + 1),
      });
      expect(mid.status).toBe(400);
      expect(((await mid.json()) as { code: string }).code).toBe("VALIDATION_FAILED");
    } finally {
      running.services.realtime.stop();
      await running.server.stop(true);
    }
  });

  test("NFR6.16 the real server: 64 KB + 1 byte is a 413 envelope, above the 6 MB cap Bun refuses it", async () => {
    const config = loadConfig({
      ALLOWED_ORIGINS: "http://localhost:3000",
      LOG_LEVEL: "error",
      UPLOADS_DIR: uploads,
    });
    const running = await startServer({
      config,
      database: h.fx.database,
      webDist: null,
      port: 0,
      services: { clock: h.fx.clock },
    });
    try {
      const url = `http://127.0.0.1:${running.server.port}/api/auth/login`;
      const headers = { "Content-Type": "application/json", Origin: "http://localhost:3000" };
      const mid = await fetch(url, { method: "POST", headers, body: " ".repeat(MAX_BODY_BYTES + 1) });
      expect(mid.status).toBe(413);
      expect(((await mid.json()) as { code: string }).code).toBe("PAYLOAD_TOO_LARGE");
      const huge = await fetch(url, { method: "POST", headers, body: new Uint8Array(HARD_BODY_CAP + 1) });
      expect(huge.status).toBe(413); // Bun's bare answer
      expect(await huge.text()).not.toContain("PAYLOAD_TOO_LARGE");
    } finally {
      // The harness owns (and closes) the database; stop only the listener.
      running.services.realtime.stop();
      await running.server.stop(true);
    }
  });
});
