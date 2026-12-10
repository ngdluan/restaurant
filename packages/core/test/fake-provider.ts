// FakeProvider: the only LLM provider any U8 test uses (NFR15.3). No network, no key, no vendor library.
import { ProviderError, type ProviderFailureKind } from "../src/ai-assistant/chain.ts";
import type { LlmPrompt, LlmProvider, ProviderId } from "../src/ai-assistant/index.ts";
import { AiAssistant, type AiAssistantDeps } from "../src/ai-assistant/index.ts";
import type { CoreFixture } from "./fixtures.ts";

export type Behaviour =
  /** Answers with this raw text at once. */
  | { kind: "text"; text: string }
  /** Answers after `ms` (real time, kept small by tests), unless aborted first. */
  | { kind: "delay"; ms: number; text: string }
  /** Fails with a typed provider error. */
  | { kind: "fail"; failure: ProviderFailureKind }
  /** Throws an untyped error whose message carries sensitive-looking text (must never reach a log or a body). */
  | { kind: "boom"; message: string }
  /** Never answers and ignores the abort signal (the chain's race must still cut it off). */
  | { kind: "hang" }
  /** Never answers but ends when the signal aborts. */
  | { kind: "hang-abortable" };

export class FakeProvider implements LlmProvider {
  readonly calls: LlmPrompt[] = [];
  aborted = 0;

  constructor(
    readonly id: ProviderId,
    private readonly script: Behaviour | ((prompt: LlmPrompt, call: number) => Behaviour),
  ) {}

  async generate(prompt: LlmPrompt, signal: AbortSignal): Promise<string> {
    this.calls.push(prompt);
    const b = typeof this.script === "function" ? this.script(prompt, this.calls.length) : this.script;
    switch (b.kind) {
      case "text":
        return b.text;
      case "delay":
        return new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => resolve(b.text), b.ms);
          signal.addEventListener("abort", () => {
            clearTimeout(timer);
            this.aborted++;
            reject(new ProviderError("timeout"));
          });
        });
      case "fail":
        throw new ProviderError(b.failure);
      case "boom":
        throw new Error(b.message);
      case "hang":
        return new Promise<string>(() => undefined);
      case "hang-abortable":
        return new Promise<string>((_, reject) =>
          signal.addEventListener("abort", () => {
            this.aborted++;
            reject(new ProviderError("timeout"));
          }),
        );
    }
  }
}

/** The JSON a well-behaved model returns. */
export const answerJson = (
  text: string,
  suggestions: { dishId: string; quantity: number; reason: string }[] = [],
) => JSON.stringify({ text, suggestions });

export interface AssistantHarness {
  assistant: AiAssistant;
  logs: { event: string; fields: Record<string, unknown> }[];
  canary: string;
}

export const TEST_CANARY = "CNRY-0123456789abcdef";

/** A real AiAssistant over the fixture database with the given fake providers; `logs` collects what it logged. */
export function makeAssistant(
  fx: CoreFixture,
  providers: readonly LlmProvider[],
  extra: Partial<Pick<AiAssistantDeps, "isEnabled" | "chain">> = {},
): AssistantHarness {
  const logs: AssistantHarness["logs"] = [];
  const assistant = new AiAssistant({
    database: fx.database,
    clock: fx.clock,
    tableSessions: fx.core.tableSessions,
    providers,
    canary: TEST_CANARY,
    log: (event, fields) => logs.push({ event, fields }),
    ...extra,
  });
  return { assistant, logs, canary: TEST_CANARY };
}
