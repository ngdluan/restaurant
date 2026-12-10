// Wiring of the real providers (BR32.1, BR37.2). The ONLY place that reads the two API keys; they are never put in
// AppConfig, never logged, never sent to the browser, and a provider without a key is simply left out of the chain.
import type { LlmProvider } from "@app/core";
import type { AppConfig } from "../config.ts";
import { DeepSeekProvider, type FetchFn } from "./deepseek.ts";
import { type GoogleOptions, GoogleProvider } from "./google.ts";

export { DeepSeekProvider, GoogleProvider };

export interface AssistantSecrets {
  deepseekKey: string | null;
  googleKey: string | null;
}

/** Reads the keys from the environment (Bun loads .env into it). A blank value counts as "not set". */
export function loadAssistantSecrets(
  env: Record<string, string | undefined> = process.env,
): AssistantSecrets {
  const read = (name: string) => env[name]?.trim() || null;
  return { deepseekKey: read("DEEPSEEK_API_KEY"), googleKey: read("GOOGLE_AI_STUDIO_API_KEY") };
}

/**
 * Dish-edit redesign (NFR1): the Pixabay key is read from the environment only and kept out of AppConfig like the AI
 * keys. A blank value counts as "not set"; the Pixabay routes then answer a clear "not configured" error.
 */
export function loadPixabayKey(env: Record<string, string | undefined> = process.env): string | null {
  return env.PIXABAY_API_KEY?.trim() || null;
}

/** The key values, for the Logger to scrub from anything it prints (NFR14.32). */
export function assistantSecretValues(secrets: AssistantSecrets): string[] {
  return [secrets.deepseekKey, secrets.googleKey].filter((v): v is string => v !== null);
}

export interface BuildProvidersOptions {
  fetchFn?: FetchFn;
  createModel?: GoogleOptions["createModel"];
}

/** DeepSeek first, Google as the fallback; a missing key drops that provider (BR32.1). */
export function buildProviders(
  assistant: AppConfig["assistant"],
  secrets: AssistantSecrets,
  options: BuildProvidersOptions = {},
): LlmProvider[] {
  const providers: LlmProvider[] = [];
  if (secrets.deepseekKey)
    providers.push(
      new DeepSeekProvider({
        apiKey: secrets.deepseekKey,
        model: assistant.deepseekModel,
        ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
      }),
    );
  if (secrets.googleKey)
    providers.push(
      new GoogleProvider({
        apiKey: secrets.googleKey,
        model: assistant.googleModel,
        ...(options.createModel ? { createModel: options.createModel } : {}),
      }),
    );
  return providers;
}
