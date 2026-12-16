import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { newShortCode, normalizeShortCode, SHORT_CODE_ALPHABET, SHORT_CODE_LENGTH } from "@app/core/ids";
import { SHORT_CODE_LOOKUPS_PER_MINUTE } from "../src/api/rate-limit.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

async function openWithShortCode() {
  const manager = await h.login("manager");
  const res = await h.call("POST", "/api/sessions", {
    cookie: manager,
    body: { tableId: h.fx.tables[0]?.id },
  });
  expect(res.status).toBe(201);
  return (await res.json()) as { joinUrl: string; shortCode: string; expiresAt: string };
}

describe("short code (FR2)", () => {
  test("FR2.1 a short code is 6 characters from the alphabet without look-alikes", () => {
    for (let i = 0; i < 200; i += 1) {
      const code = newShortCode();
      expect(code).toHaveLength(SHORT_CODE_LENGTH);
      for (const ch of code) expect(SHORT_CODE_ALPHABET).toContain(ch);
    }
    expect(SHORT_CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  test("FR2.4 typed input is compared without case, spaces and dashes", () => {
    expect(normalizeShortCode(" abc-234 ")).toBe("ABC234");
  });

  test("FR1.3/FR2.5 opening a session returns the link and the short code", async () => {
    const body = await openWithShortCode();
    expect(body.shortCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(body.joinUrl).toContain("/join/");
  });

  test("FR2.2/FR2.5 the short code joins like the link code, once, and is case-insensitive", async () => {
    const { shortCode } = await openWithShortCode();
    const info = await h.call("GET", `/api/join/${shortCode.toLowerCase()}`);
    expect(info.status).toBe(200);
    expect(await info.json()).toMatchObject({ codeState: "valid", label: "1-A" });
    const first = await h.join(shortCode);
    expect(first.res.status).toBe(200);
    const second = await h.join(shortCode);
    expect(second.res.status).toBe(409);
    expect(((await second.res.json()) as { code: string }).code).toBe("JOIN_CODE_USED");
  });

  test("FR2.5 a new code from the session gets its own short code", async () => {
    const manager = await h.login("manager");
    const opened = await h.openSession(0, manager);
    const res = await h.call("POST", `/api/sessions/${opened.sessionId}/join-codes`, { cookie: manager });
    expect(res.status).toBe(201);
    const made = (await res.json()) as { shortCode: string };
    expect(made.shortCode).toMatch(/^[A-Z2-9]{6}$/);
  });

  test("FR2 an unknown short code is NOT_FOUND", async () => {
    const res = await h.call("GET", "/api/join/ZZZZZZ");
    expect(res.status).toBe(404);
  });

  test("NFR1 short-code lookups are capped per minute (429), link codes are not", async () => {
    const { joinUrl } = await openWithShortCode();
    for (let i = 0; i < SHORT_CODE_LOOKUPS_PER_MINUTE; i += 1) {
      const res = await h.call("GET", "/api/join/ZZZZZZ");
      expect(res.status).toBe(404);
    }
    const limited = await h.call("GET", "/api/join/ZZZZZZ");
    expect(limited.status).toBe(429);
    const linkCode = joinUrl.split("/join/")[1] ?? "";
    expect((await h.call("GET", `/api/join/${linkCode}`)).status).toBe(200);
  });
});
