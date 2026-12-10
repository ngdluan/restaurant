// Spike S3 (throwaway): ADK agent calls DeepSeek first; on a (simulated) DeepSeek
// error it falls back to Google AI Studio (Gemini) via ADK's RoutedLlm.
// Keys come from the environment only and are never printed or written anywhere.
// Usage: bun --env-file=../../.env run fallback.ts [--simulate-deepseek-error]
import { BaseLlm, Gemini, InMemoryRunner, LlmAgent, type LlmRequest, type LlmResponse, RoutedLlm } from "@google/adk";

const deepseekKey = process.env.DEEPSEEK_API_KEY;
const googleKey = process.env.GOOGLE_AI_STUDIO_API_KEY;
const simulateError = process.argv.includes("--simulate-deepseek-error");

/** Minimal DeepSeek adapter (OpenAI-compatible chat completions, non-streaming). */
class DeepSeekLlm extends BaseLlm {
  constructor(private readonly apiKey: string) {
    super({ model: "deepseek-chat" });
  }

  async *generateContentAsync(req: LlmRequest): AsyncGenerator<LlmResponse, void> {
    if (simulateError) throw new Error("simulated DeepSeek outage (HTTP 503)");
    const system = String(req.config?.systemInstruction ?? "");
    const messages = [
      ...(system ? [{ role: "system", content: system }] : []),
      ...req.contents.map((c) => ({
        role: c.role === "model" ? "assistant" : "user",
        content: (c.parts ?? []).map((p) => p.text ?? "").join(""),
      })),
    ];
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: "deepseek-chat", messages }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`DeepSeek HTTP ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content ?? "";
    yield { content: { role: "model", parts: [{ text }] }, turnComplete: true };
  }

  connect(): never {
    throw new Error("live connection not supported in spike");
  }
}

if (!deepseekKey || !googleKey) {
  console.log("[S3] NOT RUN: DEEPSEEK_API_KEY and/or GOOGLE_AI_STUDIO_API_KEY not set.");
  process.exit(2);
}

let usedModel = "";
const routed = new RoutedLlm({
  models: {
    deepseek: new DeepSeekLlm(deepseekKey),
    google: new Gemini({ model: "gemini-2.5-flash", apiKey: googleKey }),
  },
  router: (_models, _req, errorContext) => {
    usedModel = errorContext?.failedKeys.has("deepseek") ? "google" : "deepseek";
    if (errorContext) console.log(`[S3] deepseek failed -> falling back to ${usedModel}`);
    return usedModel;
  },
});

const agent = new LlmAgent({ name: "s3_probe", model: routed, instruction: "Reply with exactly: pong" });
const runner = new InMemoryRunner({ agent, appName: "s3" });

try {
  let text = "";
  for await (const event of runner.runEphemeral({
    userId: "spike",
    newMessage: { role: "user", parts: [{ text: "ping" }] },
  })) {
    for (const part of event.content?.parts ?? []) text += part.text ?? "";
  }
  const expected = simulateError ? "google" : "deepseek";
  const ok = usedModel === expected && text.trim().length > 0;
  console.log(`[S3] ${ok ? "PASS" : "FAIL"}: answered by ${usedModel} (expected ${expected})`);
  process.exit(ok ? 0 : 1);
} catch (error) {
  console.error(`[S3] FAIL: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
