import { type Clock, createCore, type LlmProvider, systemClock } from "@app/core";
import type { RandomBytes } from "@app/core/ids";
import type { AppDatabase } from "@app/db";
import { Logger } from "./api/logger.ts";
import { RateLimiter } from "./api/rate-limit.ts";
import type { ApiServices } from "./api/services.ts";
import type { AppConfig } from "./config.ts";
import type { PixabayOptions } from "./pixabay.ts";
import { Realtime, type Scheduler } from "./realtime/index.ts";

export interface ServicesOptions {
  config: AppConfig;
  database: AppDatabase;
  clock?: Clock;
  logger?: Logger;
  random?: RandomBytes;
  scheduler?: Scheduler;
  epoch?: string;
  /** U8: the real providers (ai/index.ts buildProviders) or fakes in tests. Default: none. */
  providers?: LlmProvider[];
  /** U8 tests only: shorter provider budgets than the 15 s / 30 s of BR32.1. */
  assistantChain?: { providerTimeoutMs?: number; totalTimeoutMs?: number };
  /** Dish-edit redesign (NFR1): the Pixabay key (never in AppConfig) and a fake `fetch` in tests. */
  pixabay?: PixabayOptions;
}

/** Wires core blocks, the realtime bus and the commit hook (events publish only after the outermost commit). */
export function createServices(options: ServicesOptions): ApiServices {
  const { config, database } = options;
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? new Logger({ level: config.logLevel });
  const core = createCore({
    database,
    clock,
    ...(options.random ? { random: options.random } : {}),
    // U8 (BR30.5): the switch is read on every question; no provider at all means "unavailable", never an error.
    assistant: {
      providers: options.providers ?? [],
      isEnabled: () => config.assistant.enabled,
      ...(options.assistantChain ? { chain: options.assistantChain } : {}),
      // Numbers and kinds only (BR37.2, BR37.3): the core never hands a question, an answer or a key to this.
      log: (event, fields) => logger.warn(event, fields),
    },
  });
  // U6 (NFR14.36): the class of an unexpected checkout error only, never its message, SQL or the request body.
  core.checkout.hooks.onFailed = (error) =>
    logger.error("checkout.failed", { errorClass: error instanceof Error ? error.name : typeof error });
  const realtime = new Realtime({
    database,
    clock,
    logger,
    core,
    ...(options.scheduler ? { scheduler: options.scheduler } : {}),
    ...(options.epoch ? { epoch: options.epoch } : {}),
  });
  // A failing sink never turns a committed write into a 500: writeTx hands the error to this handler (U3 NFR3.2:
  // the change is saved, the missed event is recovered by the menu reload when the phone reconnects).
  database.setEventSink(
    (events) => realtime.publish(events),
    (error) =>
      logger.error("realtime.publish failed", { errorType: error instanceof Error ? error.name : "unknown" }),
  );
  return {
    database,
    clock,
    config,
    logger,
    core,
    realtime,
    rateLimiter: new RateLimiter(clock),
    pixabay: options.pixabay ?? { apiKey: null },
    staffAccess: { authenticate: (token, db) => core.staffAccess.authenticate(token, db) },
    tableSessions: {
      // Inside a write transaction (`db` given) the device's lastSeenAt is refreshed too.
      authenticateDevice: (token, db) =>
        core.tableSessions.authenticateDevice(token, db ?? database.db, db !== undefined),
    },
  };
}
