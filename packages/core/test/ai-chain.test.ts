import { describe, expect, test } from "bun:test";
import { ChainExhausted, type LlmPrompt, type ProviderFailure, runChain } from "../src/ai-assistant/index.ts";
import { FakeProvider } from "./fake-provider.ts";

const prompt: LlmPrompt = { system: "s", user: "u" };
const OK = '{"text":"hi"}';

describe("runChain (BR32)", () => {
  test("AC9.1.1 the first provider answers: the second is never called", async () => {
    const a = new FakeProvider("deepseek", { kind: "text", text: OK });
    const b = new FakeProvider("google", { kind: "text", text: OK });
    const r = await runChain([a, b], prompt);
    expect(r).toMatchObject({ text: OK, provider: "deepseek" });
    expect(b.calls).toHaveLength(0);
  });

  test("AC9.1.3 the first fails (error): the second answers and the failure is reported by kind", async () => {
    const seen: ProviderFailure[] = [];
    const a = new FakeProvider("deepseek", { kind: "fail", failure: "http_5xx" });
    const b = new FakeProvider("google", { kind: "text", text: OK });
    const r = await runChain([a, b], prompt, { onFailure: (f) => seen.push(f) });
    expect(r.provider).toBe("google");
    expect(seen.map((f) => [f.provider, f.kind])).toEqual([["deepseek", "http_5xx"]]);
  });

  test("AC9.1.3 the first runs out of its own time (small budget): the second answers", async () => {
    const a = new FakeProvider("deepseek", { kind: "hang-abortable" });
    const b = new FakeProvider("google", { kind: "text", text: OK });
    const started = performance.now();
    const r = await runChain([a, b], prompt, { providerTimeoutMs: 40, totalTimeoutMs: 400 });
    expect(r.provider).toBe("google");
    expect(a.aborted).toBe(1);
    expect(performance.now() - started).toBeLessThan(300);
  });

  test("NFR12.4 a provider that ignores the abort signal is still cut off at its budget", async () => {
    const a = new FakeProvider("deepseek", { kind: "hang" });
    const b = new FakeProvider("google", { kind: "text", text: OK });
    const r = await runChain([a, b], prompt, { providerTimeoutMs: 40, totalTimeoutMs: 400 });
    expect(r.provider).toBe("google");
  });

  test("NFR12.4 total ceiling: two slow providers end by the total budget, not by the sum of the two budgets", async () => {
    const a = new FakeProvider("deepseek", { kind: "hang" });
    const b = new FakeProvider("google", { kind: "hang" });
    const started = performance.now();
    await expect(
      runChain([a, b], prompt, { providerTimeoutMs: 80, totalTimeoutMs: 120 }),
    ).rejects.toBeInstanceOf(ChainExhausted);
    const took = performance.now() - started;
    expect(took).toBeGreaterThanOrEqual(110);
    expect(took).toBeLessThan(260);
  });

  test("BR32.1 an empty answer counts as a provider failure and hands over", async () => {
    const a = new FakeProvider("deepseek", { kind: "text", text: "   " });
    const b = new FakeProvider("google", { kind: "text", text: OK });
    const seen: ProviderFailure[] = [];
    const r = await runChain([a, b], prompt, { onFailure: (f) => seen.push(f) });
    expect(r.provider).toBe("google");
    expect(seen[0]?.kind).toBe("empty");
  });

  test("BR37.2 an untyped error (with sensitive-looking text) is reported as kind network, text never kept", async () => {
    const seen: ProviderFailure[] = [];
    const a = new FakeProvider("deepseek", {
      kind: "boom",
      message: "401 Bearer sk-live-SECRET https://api/x?key=ABC",
    });
    const b = new FakeProvider("google", { kind: "fail", failure: "http_4xx" });
    const error = await runChain([a, b], prompt, { onFailure: (f) => seen.push(f) }).catch((e) => e);
    expect(error).toBeInstanceOf(ChainExhausted);
    expect(JSON.stringify(seen)).not.toContain("SECRET");
    expect(JSON.stringify(seen)).not.toContain("ABC");
    expect((error as ChainExhausted).message).not.toContain("SECRET");
    expect(seen.map((f) => f.kind)).toEqual(["network", "http_4xx"]);
  });

  test("BR32.2 no provider at all is an exhausted chain at once", async () => {
    await expect(runChain([], prompt)).rejects.toBeInstanceOf(ChainExhausted);
  });
});
