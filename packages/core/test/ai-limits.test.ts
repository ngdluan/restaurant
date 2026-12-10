import { describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import {
  InflightGate,
  MAX_INFLIGHT,
  SlidingWindowLimiter,
  WINDOW_LIMIT,
  WINDOW_MS,
} from "../src/ai-assistant/index.ts";
import { FakeClock } from "../src/clock.ts";
import { answerJson, FakeProvider, makeAssistant } from "./fake-provider.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { openWithGuest } from "./scenario.ts";

describe("SlidingWindowLimiter (BR30.3)", () => {
  test("20 per 10 minutes per key; the 21st is refused with a Retry-After in whole seconds", () => {
    const clock = new FakeClock();
    const limiter = new SlidingWindowLimiter(clock);
    for (let i = 0; i < WINDOW_LIMIT; i++) {
      expect(limiter.hit("assistant:s1").ok).toBe(true);
      clock.advance(1000);
    }
    const refused = limiter.hit("assistant:s1");
    expect(refused.ok).toBe(false);
    // The oldest stamp is 20 s old, so 580 s remain.
    expect(refused).toEqual({ ok: false, retryAfterSeconds: 580 });
    expect(limiter.hit("assistant:s2").ok).toBe(true); // another session is not affected
  });

  test("the window slides: a slot opens when the oldest question is 10 minutes old", () => {
    const clock = new FakeClock();
    const limiter = new SlidingWindowLimiter(clock);
    for (let i = 0; i < WINDOW_LIMIT; i++) limiter.hit("k");
    expect(limiter.hit("k").ok).toBe(false);
    clock.advance(WINDOW_MS - 1);
    expect(limiter.hit("k").ok).toBe(false);
    clock.advance(1);
    expect(limiter.hit("k").ok).toBe(true);
    expect(limiter.hit("k").ok).toBe(true); // all 20 stamps were the same instant
  });

  test("a refused question does not count, and idle keys are swept", () => {
    const clock = new FakeClock();
    const limiter = new SlidingWindowLimiter(clock, 2, 1000);
    limiter.hit("a");
    limiter.hit("a");
    for (let i = 0; i < 50; i++) limiter.hit("a");
    clock.advance(1000);
    expect(limiter.hit("a").ok).toBe(true);
    limiter.hit("b");
    clock.advance(5000);
    limiter.hit("c");
    expect(limiter.size).toBe(1);
  });
});

describe("InflightGate (BR30.4)", () => {
  test("one question per key; the 5th key is refused at the process ceiling of 4; release frees the slot", () => {
    const gate = new InflightGate();
    const releases = ["a", "b", "c", "d"].map((k) => gate.acquire(k));
    expect(releases.every((r) => r !== null)).toBe(true);
    expect(MAX_INFLIGHT).toBe(4);
    expect(gate.acquire("a")).toBeNull();
    expect(gate.acquire("e")).toBeNull();
    releases[0]?.();
    releases[0]?.(); // idempotent
    expect(gate.inflight).toBe(3);
    expect(gate.acquire("e")).not.toBeNull();
  });
});

describe("limits inside AiAssistant", () => {
  let fx: CoreFixture;

  test("AC9.1.8 question 21 in 10 minutes is 429 with Retry-After and the provider is not called for it", async () => {
    fx = await createCoreFixture();
    const s = openWithGuest(fx);
    const fake = new FakeProvider("fake", { kind: "text", text: answerJson("ok") });
    const { assistant } = makeAssistant(fx, [fake]);
    for (let i = 0; i < 20; i++) {
      await assistant.ask(s.sessionId, `question ${i}`);
      fx.clock.advance(1000);
    }
    const error = await assistant.ask(s.sessionId, "one too many").catch((e) => e);
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe("RATE_LIMITED");
    expect((error as DomainError).details?.retryAfterSeconds).toBe(580);
    expect(fake.calls).toHaveLength(20);
    fx.clock.advance(WINDOW_MS);
    await assistant.ask(s.sessionId, "after the window");
  });

  test("BR30.3 a failed provider still costs one question (no refund)", async () => {
    fx = await createCoreFixture();
    const s = openWithGuest(fx);
    const fake = new FakeProvider("fake", { kind: "fail", failure: "network" });
    const { assistant } = makeAssistant(fx, [fake]);
    for (let i = 0; i < 20; i++)
      await expect(assistant.ask(s.sessionId, "q")).rejects.toMatchObject({ code: "ASSISTANT_UNAVAILABLE" });
    await expect(assistant.ask(s.sessionId, "q")).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  test("BR30.4 a second question of the same session while one is waiting is 429 and uses no quota", async () => {
    fx = await createCoreFixture();
    const s = openWithGuest(fx);
    const slow = new FakeProvider("fake", { kind: "delay", ms: 60, text: answerJson("slow") });
    const { assistant } = makeAssistant(fx, [slow]);
    const first = assistant.ask(s.sessionId, "first");
    await Bun.sleep(5);
    await expect(assistant.ask(s.sessionId, "second")).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await first;
    // 1 used by `first`; the refused second one did not count.
    for (let i = 0; i < 19; i++) await assistant.ask(s.sessionId, `q${i}`);
    await expect(assistant.ask(s.sessionId, "q")).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  test("BR30.4 at most 4 questions run at once in the whole server", async () => {
    fx = await createCoreFixture();
    const sessions = [0, 1].map((t) => openWithGuest(fx, t));
    const slow = new FakeProvider("fake", { kind: "delay", ms: 80, text: answerJson("slow") });
    const { assistant } = makeAssistant(fx, [slow]);
    // Two real sessions plus fillDish keys give four slots in flight.
    const running = [
      assistant.ask(sessions[0]?.sessionId ?? "", "a"),
      assistant.ask(sessions[1]?.sessionId ?? "", "b"),
      assistant.fillDish("acct1", "Pho").catch(() => undefined),
      assistant.fillDish("acct2", "Bun").catch(() => undefined),
    ];
    await Bun.sleep(5);
    await expect(assistant.fillDish("acct3", "Com")).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await Promise.all(running);
  });
});
