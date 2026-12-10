import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { FakeClock } from "@app/core";
import { JOIN_CODES_PER_MINUTE, RateLimiter, WRITES_PER_MINUTE } from "../src/api/rate-limit.ts";
import { createHarness, type Harness } from "./helpers.ts";

describe("U4 RateLimiter (unit)", () => {
  test("NFR6.26 allows the limit per window, refuses the next, and a new minute starts again", () => {
    const clock = new FakeClock("2026-12-09T02:00:10.000Z");
    const limiter = new RateLimiter(clock);
    for (let i = 0; i < 120; i++) expect(limiter.hit("k", 120).ok).toBe(true);
    const refused = limiter.hit("k", 120);
    expect(refused.ok).toBe(false);
    expect(refused.retryAfterSeconds).toBe(50);
    clock.advance(51_000);
    expect(limiter.hit("k", 120).ok).toBe(true);
  });

  test("NFR6.26 keys are independent and a refusal asks for a log line only once per key per minute", () => {
    const clock = new FakeClock("2026-12-09T02:00:00.000Z");
    const limiter = new RateLimiter(clock);
    for (let i = 0; i < 3; i++) limiter.hit("a", 2);
    expect(limiter.hit("b", 2).ok).toBe(true);
    const flags: boolean[] = [];
    for (let i = 0; i < 4; i++) flags.push(limiter.hit("a", 2).shouldLog);
    expect(flags).toEqual([false, false, false, false]); // the first refusal above already asked
    clock.advance(60_000);
    for (let i = 0; i < 2; i++) limiter.hit("a", 2);
    expect([limiter.hit("a", 2).shouldLog, limiter.hit("a", 2).shouldLog]).toEqual([true, false]);
  });

  test("NFR14.20 finished windows are swept so memory stays bounded", () => {
    const clock = new FakeClock("2026-12-09T02:00:00.000Z");
    const limiter = new RateLimiter(clock);
    for (let i = 0; i < 500; i++) limiter.hit(`device-${i}`, 120);
    expect(limiter.size).toBe(500);
    clock.advance(3 * 60_000);
    limiter.hit("fresh", 120);
    expect(limiter.size).toBe(1);
  });
});

describe("U4 rate limit in the pipeline", () => {
  let h: Harness;
  let guest: string;
  let sessionId: string;
  beforeEach(async () => {
    h = await createHarness();
    const opened = await h.openSession(0);
    sessionId = opened.sessionId;
    guest = (await h.join(opened.code)).cookie;
  });
  afterEach(() => h.close());

  const addLine = (cookie: string) =>
    h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie,
      body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
    });

  test("NFR6.26 the 121st write of a device in one minute is 429 RATE_LIMITED with Retry-After and one log line", async () => {
    for (let i = 0; i < WRITES_PER_MINUTE; i++) expect((await addLine(guest)).status).toBe(200);
    const refused = await addLine(guest);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
    expect(((await refused.json()) as { code: string }).code).toBe("RATE_LIMITED");
    await addLine(guest);
    await addLine(guest);
    const lines = h.logs.map((l) => JSON.parse(l) as { msg: string }).filter((l) => l.msg === "rate_limited");
    expect(lines).toHaveLength(1);
    // Nothing was written by the refused requests, and a new minute lets the device continue.
    const cart = await (await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })).json();
    expect((cart as { lines: unknown[] }).lines).toHaveLength(WRITES_PER_MINUTE);
    h.fx.clock.advance(61_000);
    expect((await addLine(guest)).status).toBe(200);
  });

  test("NFR6.26 another device or account is not affected, and reads are never counted", async () => {
    for (let i = 0; i < WRITES_PER_MINUTE + 1; i++) await addLine(guest);
    const code = (await (
      await h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: await h.login("manager") })
    ).json()) as { joinUrl: string };
    const second = (await h.join(code.joinUrl.split("/join/")[1] ?? "")).cookie;
    expect((await addLine(second)).status).toBe(200);
    expect((await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })).status).toBe(200);
    expect((await h.call("GET", "/api/menu", { cookie: guest })).status).toBe(200);
  });

  test("NFR6.26 a device may create 10 QR codes a minute; the 11th is refused", async () => {
    const make = () => h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: guest });
    for (let i = 0; i < JOIN_CODES_PER_MINUTE; i++) expect((await make()).status).toBe(201);
    const refused = await make();
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBeTruthy();
  });
});
