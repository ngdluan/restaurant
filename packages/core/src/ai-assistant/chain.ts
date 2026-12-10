// The provider gate and the fallback chain (BR32). The core knows nothing about ADK, fetch or any vendor: it gets a
// list of `LlmProvider`s. Real ones live in apps/server/src/ai; tests use FakeProvider.

/** What goes to the model: instructions (with the menu as data) and the customer turn (as data). */
export interface LlmPrompt {
  system: string;
  user: string;
}

export type ProviderId = "deepseek" | "google" | "fake";

export interface LlmProvider {
  /** Internal name; the only provider detail that reaches a log line. */
  readonly id: ProviderId;
  /** Raw model text. Must stop when `signal` aborts. Must not put secrets or request data in a thrown error. */
  generate(prompt: LlmPrompt, signal: AbortSignal): Promise<string>;
}

export type ProviderFailureKind = "timeout" | "http_4xx" | "http_5xx" | "network" | "empty";

/** A provider failure, described by kind only: never the HTTP body, URL or message of the vendor (BR37.2). */
export class ProviderError extends Error {
  constructor(readonly kind: ProviderFailureKind) {
    super(`provider failed: ${kind}`);
    this.name = "ProviderError";
  }
}

export interface ProviderFailure {
  provider: ProviderId;
  kind: ProviderFailureKind;
  durationMs: number;
}

/** Every provider failed (or none is configured, or the total budget ran out). Carries kinds only. */
export class ChainExhausted extends Error {
  constructor(readonly failures: ProviderFailure[]) {
    super("all providers failed");
    this.name = "ChainExhausted";
  }
}

export const PROVIDER_TIMEOUT_MS = 15_000;
export const TOTAL_TIMEOUT_MS = 30_000;

export interface ChainOptions {
  providerTimeoutMs?: number;
  totalTimeoutMs?: number;
  /** Called once per failed provider, before the next one is tried (the caller logs `assistant.provider_failed`). */
  onFailure?: (failure: ProviderFailure) => void;
}

export interface ChainResult {
  text: string;
  provider: ProviderId;
  durationMs: number;
}

function classify(error: unknown): ProviderFailureKind {
  return error instanceof ProviderError ? error.kind : "network";
}

/**
 * BR32.1: providers in order, each with min(15 s, time left of 30 s). A provider that fails, times out or answers
 * empty hands over to the next one. A wrong-shaped answer is NOT a failure here (BR33.1): this function only sees text.
 * The wait is a `Promise.race` with the abort signal, so the ceiling holds even if the provider ignores the signal.
 */
export async function runChain(
  providers: readonly LlmProvider[],
  prompt: LlmPrompt,
  options: ChainOptions = {},
): Promise<ChainResult> {
  const perProvider = options.providerTimeoutMs ?? PROVIDER_TIMEOUT_MS;
  const total = options.totalTimeoutMs ?? TOTAL_TIMEOUT_MS;
  const started = performance.now();
  const failures: ProviderFailure[] = [];

  for (const provider of providers) {
    const left = total - (performance.now() - started);
    if (left <= 0) break;
    const begun = performance.now();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => {
          controller.abort();
          reject(new ProviderError("timeout"));
        },
        Math.min(perProvider, left),
      );
    });
    try {
      const call = Promise.resolve().then(() => provider.generate(prompt, controller.signal));
      // A call that loses the race must not raise an unhandled rejection later.
      call.catch(() => undefined);
      const text = await Promise.race([call, timedOut]);
      if (typeof text !== "string" || text.trim() === "") throw new ProviderError("empty");
      return { text, provider: provider.id, durationMs: Math.round(performance.now() - started) };
    } catch (error) {
      const failure: ProviderFailure = {
        provider: provider.id,
        kind: classify(error),
        durationMs: Math.round(performance.now() - begun),
      };
      failures.push(failure);
      options.onFailure?.(failure);
    } finally {
      clearTimeout(timer);
      timedOut.catch(() => undefined);
    }
  }
  throw new ChainExhausted(failures);
}
