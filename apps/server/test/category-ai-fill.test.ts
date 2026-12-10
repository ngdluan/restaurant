// POST /admin/categories/ai-fill through the real ApiLayer; the only AI is FakeProvider (no network).
import { afterEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { FakeProvider } from "../../../packages/core/test/fake-provider.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
afterEach(() => h.close());

const okProvider = () =>
  new FakeProvider("fake", {
    kind: "text",
    text: JSON.stringify({ description: "Warm noodle soups and broths." }),
  });
const fill = (cookie: string | undefined, body: unknown) =>
  h.call("POST", "/api/admin/categories/ai-fill", { ...(cookie ? { cookie } : {}), body, key: null });

describe("POST /admin/categories/ai-fill (FR6.2)", () => {
  test("FR6.2 Manager gets a description with aiSuggested; only the name reaches the model; nothing is saved", async () => {
    const provider = okProvider();
    h = await createHarness({ providers: [provider] });
    const before = h.fx.database.db.select().from(schema.category).all();
    const res = await fill(await h.login("manager"), { name: "Noodle soups" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ description: "Warm noodle soups and broths.", aiSuggested: true });
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.user).toContain("Noodle soups");
    expect(provider.calls[0]?.system).not.toContain("Phở"); // no dish or menu data is sent
    expect(h.fx.database.db.select().from(schema.category).all()).toEqual(before);
  });

  test("FR6.2 401 without a cookie; Waiter, Kitchen are 403; an empty or over-long name is 400", async () => {
    h = await createHarness({ providers: [okProvider()] });
    expect((await fill(undefined, { name: "Soups" })).status).toBe(401);
    for (const who of ["waiter", "kitchen"] as const)
      expect((await fill(await h.login(who), { name: "Soups" })).status).toBe(403);
    const manager = await h.login("manager");
    expect((await fill(manager, { name: "" })).status).toBe(400);
    expect((await fill(manager, { name: "x".repeat(61) })).status).toBe(400);
  });

  test("NFR5 when every provider fails the answer is 502 and the manager can still type a description", async () => {
    h = await createHarness({
      providers: [new FakeProvider("deepseek", { kind: "fail", failure: "http_5xx" })],
    });
    const res = await fill(await h.login("manager"), { name: "Soups" });
    expect(res.status).toBe(502);
    expect(((await res.json()) as { code: string }).code).toBe("ASSISTANT_UNAVAILABLE");
  });

  test("NFR1 an answer that is not JSON with a description is a 502, never shown", async () => {
    h = await createHarness({ providers: [new FakeProvider("fake", { kind: "text", text: "just text" })] });
    expect((await fill(await h.login("manager"), { name: "Soups" })).status).toBe(502);
  });
});
