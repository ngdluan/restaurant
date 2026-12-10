// U8 routes through the real ApiLayer, a real core and a real database; the only AI is FakeProvider (no network).
import { afterEach, describe, expect, test } from "bun:test";
import { ERROR_MESSAGE } from "@app/contracts";
import { schema } from "@app/db";
import { answerJson, FakeProvider } from "../../../packages/core/test/fake-provider.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
afterEach(() => h.close());

const SECRET_QUESTION = "my secret allergy question about peanuts";

async function guestOnTable(table = 0) {
  const manager = await h.login("manager");
  const { sessionId, code } = await h.openSession(table, manager);
  const guest = (await h.join(code)).cookie;
  return { sessionId, guest, manager };
}

const ask = (sessionId: string, cookie: string | undefined, question: unknown) =>
  h.call("POST", `/api/sessions/${sessionId}/assistant`, {
    ...(cookie ? { cookie } : {}),
    body: { question },
    key: null,
  });

const okProvider = () =>
  new FakeProvider("fake", () => ({
    kind: "text",
    text: answerJson("Try this", [{ dishId: h.fx.dishes[3]?.id ?? "", quantity: 2, reason: "Light" }]),
  }));

describe("POST /sessions/{sessionId}/assistant", () => {
  test("AC9.1.1 the guest of the session gets text and a card; the cart is unchanged; no Idempotency-Key is needed", async () => {
    h = await createHarness({ providers: [okProvider()] });
    const { sessionId, guest } = await guestOnTable();
    const cartBefore = await (
      await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })
    ).text();
    const res = await ask(sessionId, guest, "Something light for 2?");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      text: "Try this",
      suggestions: [{ dishId: h.fx.dishes[3]?.id, quantity: 2, reason: "Light" }],
    });
    const cartAfter = await (
      await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })
    ).text();
    expect(cartAfter).toBe(cartBefore);
  });

  test("BR30.1 no cookie is 401; staff of every role are 403; a device of another session is 403", async () => {
    h = await createHarness({ providers: [okProvider()] });
    const one = await guestOnTable(0);
    const two = await guestOnTable(1);
    expect((await ask(one.sessionId, undefined, "hi")).status).toBe(401);
    for (const who of ["manager", "waiter", "kitchen", "owner"] as const) {
      expect((await ask(one.sessionId, await h.login(who), "hi")).status, who).toBe(403);
    }
    expect((await ask(one.sessionId, two.guest, "hi")).status).toBe(403);
    expect((await ask(one.sessionId, one.guest, "hi")).status).toBe(200);
  });

  test("BR30.1 a closed session is 409 SESSION_CLOSED and the provider is not called", async () => {
    const provider = okProvider();
    h = await createHarness({ providers: [provider] });
    const { sessionId, guest } = await guestOnTable();
    h.services.database.writeTx((tx) =>
      h.services.core.tableSessions.closeSession(
        tx,
        { kind: "staff", id: h.fx.accounts.manager.id, role: "Manager", displayName: "Manager" },
        sessionId,
      ),
    );
    const res = await ask(sessionId, guest, "hi");
    expect(res.status).toBe(409);
    expect(((await res.json()) as { code: string }).code).toBe("SESSION_CLOSED");
    expect(provider.calls).toHaveLength(0);
  });

  test("BR30.2 an empty or whitespace question is 400 on `question`; over 500 characters is 400 too", async () => {
    h = await createHarness({ providers: [okProvider()] });
    const { sessionId, guest } = await guestOnTable();
    for (const q of ["", "   ", "\u0000\u0007", "x".repeat(501), 42]) {
      const res = await ask(sessionId, guest, q);
      expect(res.status, JSON.stringify(q).slice(0, 20)).toBe(400);
      const body = (await res.json()) as { code: string; details?: { fields?: Record<string, string> } };
      expect(body.code).toBe("VALIDATION_FAILED");
      expect(Object.keys(body.details?.fields ?? {})).toContain("question");
    }
  });

  test("AC9.1.8 the 21st question in 10 minutes is 429 with the standard message and a Retry-After header", async () => {
    h = await createHarness({ providers: [okProvider()] });
    const { sessionId, guest } = await guestOnTable();
    for (let i = 0; i < 20; i++) {
      expect((await ask(sessionId, guest, `q${i}`)).status).toBe(200);
      h.fx.clock.advance(1000);
    }
    const res = await ask(sessionId, guest, "q21");
    expect(res.status).toBe(429);
    expect(((await res.json()) as { message: string }).message).toBe("Please try again in a few minutes");
    expect(Number(res.headers.get("Retry-After"))).toBe(580);
    h.fx.clock.advance(10 * 60 * 1000);
    expect((await ask(sessionId, guest, "later")).status).toBe(200);
  });

  test("AC9.1.4 both providers fail: 502 ASSISTANT_UNAVAILABLE with the standard message and no vendor detail", async () => {
    const a = new FakeProvider("deepseek", {
      kind: "boom",
      message: "401 Bearer sk-live-SECRET-1234 api.deepseek.com",
    });
    const b = new FakeProvider("google", { kind: "fail", failure: "http_5xx" });
    h = await createHarness({ providers: [a, b] });
    const { sessionId, guest } = await guestOnTable();
    const res = await ask(sessionId, guest, SECRET_QUESTION);
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(JSON.parse(text).code).toBe("ASSISTANT_UNAVAILABLE");
    expect(JSON.parse(text).message).toBe(ERROR_MESSAGE.ASSISTANT_UNAVAILABLE);
    for (const leaked of ["deepseek", "google", "SECRET", "Bearer", "5xx", "api."])
      expect(text).not.toContain(leaked);
    // The chain ran once each and never again on the server (no automatic resend).
    expect(a.calls).toHaveLength(1);
    expect(b.calls).toHaveLength(1);
  });

  test("AC9.1.3 DeepSeek fails, Google answers: a normal 200", async () => {
    const a = new FakeProvider("deepseek", { kind: "fail", failure: "network" });
    h = await createHarness({ providers: [a, okProvider()] });
    const { sessionId, guest } = await guestOnTable();
    const res = await ask(sessionId, guest, "hi");
    expect(res.status).toBe(200);
    expect(a.calls).toHaveLength(1);
  });

  test("BR30.5 switch off or no provider: 502 at once and no provider call", async () => {
    const provider = okProvider();
    h = await createHarness({ providers: [provider] });
    h.services.config.assistant.enabled = false;
    const { sessionId, guest } = await guestOnTable();
    expect((await ask(sessionId, guest, "hi")).status).toBe(502);
    expect(provider.calls).toHaveLength(0);
    h.close();
    h = await createHarness();
    const again = await guestOnTable();
    expect((await ask(again.sessionId, again.guest, "hi")).status).toBe(502);
  });

  test("NFR14.30 the log has counts and kinds only: no question, no answer, no key", async () => {
    const fail = new FakeProvider("deepseek", { kind: "boom", message: "Bearer sk-live-SECRET-1234" });
    h = await createHarness({ providers: [fail, okProvider()] });
    const { sessionId, guest } = await guestOnTable();
    await ask(sessionId, guest, SECRET_QUESTION);
    const all = h.logs.join("\n");
    expect(all).toContain("assistant.ask");
    expect(all).toContain("assistant.provider_failed");
    expect(all).not.toContain("peanuts");
    expect(all).not.toContain("Try this");
    expect(all).not.toContain("SECRET");
  });
});

describe("POST /admin/dishes/ai-fill", () => {
  const fillProvider = () =>
    new FakeProvider("fake", {
      kind: "text",
      text: JSON.stringify({
        description: "A warm noodle soup.",
        categoryId: null,
        ingredientIds: [],
        kcal: 450,
        newIngredientNames: ["Star anise"],
      }),
    });
  const fill = (cookie: string | undefined, body: unknown) =>
    h.call("POST", "/api/admin/dishes/ai-fill", { ...(cookie ? { cookie } : {}), body, key: null });

  test("AC9.3.1 Manager and SuperAdmin get suggestions with aiSuggested; nothing is saved", async () => {
    h = await createHarness({ providers: [fillProvider()] });
    const dishes = () => h.fx.database.db.select().from(schema.dish).all().length;
    const ingredients = () => h.fx.database.db.select().from(schema.ingredient).all().length;
    const before = [dishes(), ingredients()];
    for (const who of ["manager", "owner"] as const) {
      const res = await fill(await h.login(who), { name: "Pho" });
      expect(res.status, who).toBe(200);
      expect(await res.json()).toEqual({
        description: "A warm noodle soup.",
        ingredientIds: [],
        categoryId: null,
        kcal: 450,
        newIngredientNames: ["Star anise"],
        aiSuggested: true,
      });
    }
    expect([dishes(), ingredients()]).toEqual(before);
  });

  test("AC9.3.2 401 without a cookie; Waiter, Kitchen and a guest are 403; a bad body is 400", async () => {
    h = await createHarness({ providers: [fillProvider()] });
    const { guest } = await guestOnTable();
    expect((await fill(undefined, { name: "Pho" })).status).toBe(401);
    for (const cookie of [await h.login("waiter"), await h.login("kitchen"), guest])
      expect((await fill(cookie, { name: "Pho" })).status).toBe(403);
    const manager = await h.login("manager");
    expect((await fill(manager, { name: "" })).status).toBe(400);
    expect((await fill(manager, { name: "x".repeat(81) })).status).toBe(400);
    expect((await fill(manager, {})).status).toBe(400);
  });

  test("AC9.3.3 both providers fail: 502 and nothing changes; the 21st use in 10 minutes is 429", async () => {
    const fail = new FakeProvider("deepseek", { kind: "fail", failure: "http_5xx" });
    h = await createHarness({ providers: [fail] });
    const manager = await h.login("manager");
    for (let i = 0; i < 20; i++) expect((await fill(manager, { name: "Pho" })).status).toBe(502);
    const limited = await fill(manager, { name: "Pho" });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).not.toBeNull();
  });
});
