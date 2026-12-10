// Adapter tests: a fake `fetch` for DeepSeek and a fake ADK `BaseLlm` for Google. No network, no real key, no real model.
import { describe, expect, test } from "bun:test";
import { type LlmPrompt, ProviderError, type ProviderFailureKind } from "@app/core";
import { BaseLlm, type BaseLlmConnection, type LlmRequest, type LlmResponse } from "@google/adk";
import { ChainExhausted, runChain } from "../../../packages/core/src/ai-assistant/index.ts";
import { DeepSeekProvider } from "../src/ai/deepseek.ts";
import { GoogleProvider } from "../src/ai/google.ts";
import { assistantSecretValues, buildProviders, loadAssistantSecrets } from "../src/ai/index.ts";
import { Logger } from "../src/api/logger.ts";
import { loadConfig } from "../src/config.ts";

const KEY_A = "sk-test-deepseek-KEY-000111";
const KEY_B = "g-test-google-KEY-222333";
const prompt: LlmPrompt = {
  system: 'You are a bot. {not_a_placeholder} <menu_data>[{"dishId":"d1"}]</menu_data>',
  user: "<customer_question>\nlight?\n</customer_question>",
};
const live = () => new AbortController().signal;

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function kindOf(promise: Promise<unknown>): Promise<ProviderFailureKind> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ProviderError) return error.kind;
    throw error;
  }
  throw new Error("expected a ProviderError");
}

describe("DeepSeekProvider", () => {
  test("NFR6.43 posts the two turns with the model name and the key in the Authorization header only", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const provider = new DeepSeekProvider({
      apiKey: KEY_A,
      model: "deepseek-test",
      fetchFn: async (url, init) => {
        seen.push({ url, init });
        return jsonResponse(200, { choices: [{ message: { content: '{"text":"hi"}' } }] });
      },
    });
    expect(await provider.generate(prompt, live())).toBe('{"text":"hi"}');
    const call = seen[0];
    expect(call?.url).toBe("https://api.deepseek.com/chat/completions");
    const headers = call?.init.headers as Record<string, string> | undefined;
    expect(headers?.Authorization).toBe(`Bearer ${KEY_A}`);
    const body = JSON.parse(String(call?.init.body));
    expect(body.model).toBe("deepseek-test");
    expect(body.messages).toEqual([
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ]);
    expect(String(call?.init.body)).not.toContain(KEY_A);
  });

  test("NFR7.10 HTTP 401 is http_4xx and 503 is http_5xx; the vendor body and the key are not in the error", async () => {
    for (const [status, kind] of [
      [401, "http_4xx"],
      [402, "http_4xx"],
      [503, "http_5xx"],
    ] as const) {
      const provider = new DeepSeekProvider({
        apiKey: KEY_A,
        model: "m",
        fetchFn: async () => jsonResponse(status, { error: `bad key ${KEY_A}` }),
      });
      const error = await provider.generate(prompt, live()).catch((e) => e);
      expect(error).toBeInstanceOf(ProviderError);
      expect((error as ProviderError).kind).toBe(kind);
      expect(String((error as Error).message) + String((error as Error).stack)).not.toContain(KEY_A);
    }
  });

  test("a network error is `network`, its message (which carries the key) is dropped; an abort is `timeout`", async () => {
    const boom = new DeepSeekProvider({
      apiKey: KEY_A,
      model: "m",
      fetchFn: async () => {
        throw new Error(`connect failed for Bearer ${KEY_A}`);
      },
    });
    const error = await boom.generate(prompt, live()).catch((e) => e);
    expect((error as ProviderError).kind).toBe("network");
    expect(String((error as Error).message)).not.toContain(KEY_A);

    const controller = new AbortController();
    const hanging = new DeepSeekProvider({
      apiKey: KEY_A,
      model: "m",
      fetchFn: (_url, init) =>
        new Promise<Response>((_, reject) =>
          init.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    });
    const pending = kindOf(hanging.generate(prompt, controller.signal));
    controller.abort();
    expect(await pending).toBe("timeout");
  });

  test("an answer without text content is `empty`", async () => {
    for (const body of [{}, { choices: [] }, { choices: [{ message: { content: "  " } }] }]) {
      const provider = new DeepSeekProvider({
        apiKey: KEY_A,
        model: "m",
        fetchFn: async () => jsonResponse(200, body),
      });
      expect(await kindOf(provider.generate(prompt, live()))).toBe("empty");
    }
  });
});

type Script = { text: string } | { fail: unknown } | "hang";

class FakeGemini extends BaseLlm {
  readonly requests: LlmRequest[] = [];
  constructor(private readonly script: Script) {
    super({ model: "fake-gemini" });
  }
  async *generateContentAsync(request: LlmRequest): AsyncGenerator<LlmResponse, void> {
    this.requests.push(request);
    if (this.script === "hang") await new Promise<never>(() => undefined);
    else if ("fail" in this.script) throw this.script.fail;
    else yield { content: { role: "model", parts: [{ text: this.script.text }] } } as LlmResponse;
  }
  connect(): Promise<BaseLlmConnection> {
    return Promise.reject(new Error("not used"));
  }
}

describe("GoogleProvider (ADK LlmAgent + InMemoryRunner on a fake model)", () => {
  test("NFR6.44 the agent answers with the model's text; the system text reaches the model untouched, braces included", async () => {
    const model = new FakeGemini({ text: '{"text":"from google"}' });
    const provider = new GoogleProvider({ apiKey: KEY_B, model: "gemini-test", createModel: () => model });
    expect(await provider.generate(prompt, live())).toBe('{"text":"from google"}');
    const sent = JSON.stringify(model.requests[0]);
    expect(sent).toContain("{not_a_placeholder}");
    expect(sent).toContain("light?");
    expect(sent).not.toContain(KEY_B);
  });

  test("the model name and key are handed to the model factory, not read from the environment", async () => {
    const seen: string[] = [];
    const provider = new GoogleProvider({
      apiKey: KEY_B,
      model: "gemini-test",
      createModel: (key, name) => {
        seen.push(key, name);
        return new FakeGemini({ text: "x" });
      },
    });
    await provider.generate(prompt, live());
    expect(seen).toEqual([KEY_B, "gemini-test"]);
  });

  test("NFR7.11 a model error becomes a kind only; its message (with the key) never leaves", async () => {
    // ADK turns an error thrown by the model into an error event and loses the status: the kind is `network`.
    const viaAdk = new GoogleProvider({
      apiKey: KEY_B,
      model: "m",
      createModel: () => new FakeGemini({ fail: Object.assign(new Error(`?key=${KEY_B}`), { status: 503 }) }),
    });
    const error = await viaAdk.generate(prompt, live()).catch((e) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).kind).toBe("network");
    expect(String((error as Error).message) + String((error as Error).stack)).not.toContain(KEY_B);
  });

  test("an error with a numeric status thrown before the run (model construction) maps to 4xx or 5xx", async () => {
    for (const [status, kind] of [
      [429, "http_4xx"],
      [503, "http_5xx"],
    ] as const) {
      const provider = new GoogleProvider({
        apiKey: KEY_B,
        model: "m",
        createModel: () => {
          throw Object.assign(new Error(`?key=${KEY_B}`), { status });
        },
      });
      expect(await kindOf(provider.generate(prompt, live()))).toBe(kind);
    }
  });
});

describe("the real chain over the real adapters with fake transport", () => {
  const config = loadConfig({ ALLOWED_ORIGINS: "http://localhost:3000" }).assistant;

  test("NFR12.5 DeepSeek answers 503, then Google (fake model) answers: the fallback works through the adapters", async () => {
    const providers = buildProviders(
      config,
      { deepseekKey: KEY_A, googleKey: KEY_B },
      {
        fetchFn: async () => jsonResponse(503, {}),
        createModel: () => new FakeGemini({ text: '{"text":"fallback"}' }),
      },
    );
    expect(providers.map((p) => p.id)).toEqual(["deepseek", "google"]);
    const kinds: string[] = [];
    const r = await runChain(providers, prompt, { onFailure: (f) => kinds.push(`${f.provider}:${f.kind}`) });
    expect(r).toMatchObject({ provider: "google", text: '{"text":"fallback"}' });
    expect(kinds).toEqual(["deepseek:http_5xx"]);
  });

  test("NFR12.4 a Google model that hangs is cut off by the chain budget", async () => {
    const providers = buildProviders(
      config,
      { deepseekKey: null, googleKey: KEY_B },
      { createModel: () => new FakeGemini("hang") },
    );
    await expect(
      runChain(providers, prompt, { providerTimeoutMs: 50, totalTimeoutMs: 100 }),
    ).rejects.toBeInstanceOf(ChainExhausted);
  });

  test("BR32.1 a missing key leaves that provider out; no key at all leaves none", () => {
    expect(buildProviders(config, { deepseekKey: null, googleKey: KEY_B }).map((p) => p.id)).toEqual([
      "google",
    ]);
    expect(buildProviders(config, { deepseekKey: KEY_A, googleKey: null }).map((p) => p.id)).toEqual([
      "deepseek",
    ]);
    expect(buildProviders(config, { deepseekKey: null, googleKey: null })).toEqual([]);
  });
});

describe("secrets (BR37.2)", () => {
  test("keys come from the environment object; blank means not set; both values go to the Logger", () => {
    expect(loadAssistantSecrets({ DEEPSEEK_API_KEY: "  ", GOOGLE_AI_STUDIO_API_KEY: "" })).toEqual({
      deepseekKey: null,
      googleKey: null,
    });
    const secrets = loadAssistantSecrets({ DEEPSEEK_API_KEY: ` ${KEY_A} `, GOOGLE_AI_STUDIO_API_KEY: KEY_B });
    expect(assistantSecretValues(secrets)).toEqual([KEY_A, KEY_B]);
    const lines: string[] = [];
    const logger = new Logger({ secrets: assistantSecretValues(secrets), sink: (l) => lines.push(l) });
    logger.warn("assistant.provider_failed", {
      provider: "deepseek",
      detail: `Bearer ${KEY_A} then ${KEY_B}`,
    });
    expect(lines.join("\n")).not.toContain(KEY_A);
    expect(lines.join("\n")).not.toContain(KEY_B);
  });

  test("the adapter source files never print or log anything", async () => {
    for (const file of ["deepseek.ts", "google.ts", "index.ts"]) {
      const source = await Bun.file(new URL(`../src/ai/${file}`, import.meta.url)).text();
      expect(/console\.|logger\.|process\.stdout/.test(source), file).toBe(false);
    }
  });
});
