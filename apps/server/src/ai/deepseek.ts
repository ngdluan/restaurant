// DeepSeek adapter (BR32.1, NFR6.43): OpenAI-compatible chat completions over plain `fetch`, no streaming.
// The key goes in the Authorization header only. A failure is reported by KIND (timeout, http_4xx, http_5xx, network,
// empty); the vendor's body, status text, URL and message never leave this file (BR37.2).
import { type LlmPrompt, type LlmProvider, ProviderError } from "@app/core";

export const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const MAX_TOKENS = 900;

export type FetchFn = (input: string, init: RequestInit) => Promise<Response>;

export interface DeepSeekOptions {
  apiKey: string;
  model: string;
  /** Replaced by a fake in tests: the real network is never used by a test. */
  fetchFn?: FetchFn;
  url?: string;
}

export class DeepSeekProvider implements LlmProvider {
  readonly id = "deepseek" as const;
  private readonly fetchFn: FetchFn;

  constructor(private readonly options: DeepSeekOptions) {
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
  }

  async generate(prompt: LlmPrompt, signal: AbortSignal): Promise<string> {
    let response: Response;
    try {
      response = await this.fetchFn(this.options.url ?? DEEPSEEK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.options.apiKey}` },
        body: JSON.stringify({
          model: this.options.model,
          stream: false,
          temperature: 0.3,
          max_tokens: MAX_TOKENS,
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user },
          ],
        }),
        signal,
      });
    } catch {
      throw new ProviderError(signal.aborted ? "timeout" : "network");
    }
    if (!response.ok) {
      // Drain nothing: the body is never read, so no vendor text can reach an error.
      throw new ProviderError(response.status >= 500 ? "http_5xx" : "http_4xx");
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ProviderError(signal.aborted ? "timeout" : "empty");
    }
    const content = (json as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]
      ?.message?.content;
    if (typeof content !== "string" || content.trim() === "") throw new ProviderError("empty");
    return content;
  }
}
