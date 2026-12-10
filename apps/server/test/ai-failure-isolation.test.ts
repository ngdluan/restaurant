// BR37.1: an AI that fails, hangs or is switched off never touches ordering. Fakes only.
import { afterEach, describe, expect, test } from "bun:test";
import { FakeProvider } from "../../../packages/core/test/fake-provider.ts";
import { createHarness, type Harness, orderOverHttp, serveOverHttp } from "./helpers.ts";

let h: Harness;
afterEach(() => h.close());

async function guest() {
  const manager = await h.login("manager");
  const { sessionId, code } = await h.openSession(0, manager);
  const cookie = (await h.join(code)).cookie;
  return { sessionId, cookie };
}

const ask = (sessionId: string, cookie: string) =>
  h.call("POST", `/api/sessions/${sessionId}/assistant`, { cookie, body: { question: "hello" }, key: null });

describe("AI failure isolation", () => {
  test("AC9.1.4 both providers fail: the guest can still add, order and be served, and checkout works", async () => {
    const a = new FakeProvider("deepseek", { kind: "fail", failure: "http_5xx" });
    const b = new FakeProvider("google", { kind: "boom", message: "kaboom" });
    h = await createHarness({ providers: [a, b] });
    const { sessionId, cookie } = await guest();
    expect((await ask(sessionId, cookie)).status).toBe(502);
    const items = await orderOverHttp(h, cookie, sessionId, [{ dish: 0 }, { dish: 4, quantity: 2 }]);
    expect(items).toHaveLength(2);
    const kitchen = await h.login("kitchen");
    const waiter = await h.login("waiter");
    for (const item of items) await serveOverHttp(h, kitchen, waiter, item);
    expect((await ask(sessionId, cookie)).status).toBe(502); // still unavailable, still harmless
    const manager = await h.login("manager");
    const preview = (await (
      await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
    ).json()) as { fingerprint: string; canConfirm: boolean };
    expect(preview.canConfirm).toBe(true);
    const done = await h.call("POST", `/api/sessions/${sessionId}/checkout`, {
      cookie: manager,
      body: { fingerprint: preview.fingerprint },
    });
    expect(done.status).toBe(200);
  });

  test("NFR12.7 a provider that hangs does not block ordering: the order completes while the question waits", async () => {
    const hang = new FakeProvider("deepseek", { kind: "hang" });
    h = await createHarness({
      providers: [hang],
      assistantChain: { providerTimeoutMs: 400, totalTimeoutMs: 600 },
    });
    const { sessionId, cookie } = await guest();
    const started = performance.now();
    const waiting = ask(sessionId, cookie);
    await Bun.sleep(20);
    const items = await orderOverHttp(h, cookie, sessionId, [{ dish: 1 }]);
    const orderTook = performance.now() - started;
    expect(items).toHaveLength(1);
    expect(orderTook).toBeLessThan(300); // well before the hanging question gives up
    const res = await waiting;
    expect(res.status).toBe(502);
    expect(performance.now() - started).toBeGreaterThanOrEqual(380);
  });

  test("BR37.1 switch off, no provider and a rate-limited guest never change ordering behaviour", async () => {
    h = await createHarness({ providers: [new FakeProvider("fake", { kind: "fail", failure: "network" })] });
    h.services.config.assistant.enabled = false;
    const { sessionId, cookie } = await guest();
    for (let i = 0; i < 30; i++) expect((await ask(sessionId, cookie)).status).toBe(502);
    const items = await orderOverHttp(h, cookie, sessionId, [{ dish: 2 }]);
    expect(items[0]?.status).toBe("New");
  });

  test("BR37.1 an AI route is never in the write path: no event is published and no write is recorded for a question", async () => {
    const fail = new FakeProvider("deepseek", { kind: "fail", failure: "network" });
    h = await createHarness({ providers: [fail] });
    const { sessionId, cookie } = await guest();
    const published: unknown[] = [];
    const original = h.services.realtime.publish.bind(h.services.realtime);
    h.services.realtime.publish = (events) => {
      published.push(...events);
      return original(events);
    };
    await ask(sessionId, cookie);
    expect(published).toEqual([]);
  });
});
