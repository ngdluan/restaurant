// Google AI Studio adapter (BR32.1, NFR6.44): an ADK `LlmAgent` (no tools, so it can write nothing) on the ADK `Gemini`
// model, run with `InMemoryRunner.runEphemeral` so no ADK session survives a question (BR31.4).
// The key is passed to `Gemini` explicitly: the library never reads it from the environment (tech-stack-decisions.md).
// ADK's runEphemeral takes no abort signal, so a call that outlives its budget is abandoned by the chain's race and
// the event loop below stops reading as soon as the signal fires; concurrent runs are bounded by the core (max 4).
// UNVERIFIED with a real key at build time: the manual check in code-summary.md (S2/S3) closes that gap.

import { type LlmPrompt, type LlmProvider, ProviderError, type ProviderFailureKind } from "@app/core";
import { type BaseLlm, Gemini, InMemoryRunner, LlmAgent } from "@google/adk";

export interface GoogleOptions {
  apiKey: string;
  model: string;
  /** Replaced by a fake `BaseLlm` in tests: the real Gemini model (and its network) is never built by a test. */
  createModel?: (apiKey: string, model: string) => BaseLlm;
}

/** Kind of an ADK or SDK error from its numeric status when it has one; never from its message (BR37.2). */
function kindOf(error: unknown, signal: AbortSignal): ProviderFailureKind {
  if (signal.aborted) return "timeout";
  if (error instanceof ProviderError) return error.kind;
  const status = (error as { status?: unknown; code?: unknown } | null)?.status;
  if (typeof status === "number") return status >= 500 ? "http_5xx" : status >= 400 ? "http_4xx" : "network";
  return "network";
}

export class GoogleProvider implements LlmProvider {
  readonly id = "google" as const;

  constructor(private readonly options: GoogleOptions) {}

  async generate(prompt: LlmPrompt, signal: AbortSignal): Promise<string> {
    const { apiKey, model } = this.options;
    try {
      const llm = this.options.createModel?.(apiKey, model) ?? new Gemini({ model, apiKey });
      // A function instruction is used as is: a string would have `{name}` placeholders replaced from session state,
      // and the menu is JSON full of braces.
      const agent = new LlmAgent({ name: "menuAdvisor", model: llm, instruction: () => prompt.system });
      const runner = new InMemoryRunner({ agent, appName: "table-ordering-assistant" });
      let text = "";
      for await (const event of runner.runEphemeral({
        userId: "guest",
        newMessage: { role: "user", parts: [{ text: prompt.user }] },
      })) {
        if (signal.aborted) throw new ProviderError("timeout");
        // ADK turns a model error into an event (the SDK status is lost, the code is "UNKNOWN_ERROR"); only the
        // code is looked at, never errorMessage, which can echo a URL with the key.
        if (event.errorCode || event.errorMessage) {
          const code = Number(event.errorCode);
          throw new ProviderError(code >= 500 ? "http_5xx" : code >= 400 ? "http_4xx" : "network");
        }
        for (const part of event.content?.parts ?? []) if (!part.thought) text += part.text ?? "";
      }
      if (text.trim() === "") throw new ProviderError("empty");
      return text;
    } catch (error) {
      throw new ProviderError(kindOf(error, signal));
    }
  }
}
