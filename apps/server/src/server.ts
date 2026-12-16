import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { HARD_BODY_CAP } from "@app/contracts";
import { menuCatalog, purgeOrphanAvatars, shopProfile } from "@app/core";
import { type AppDatabase, ensureNameKeys, openDatabase, pendingMigrations } from "@app/db";
import { assistantSecretValues, buildProviders, loadAssistantSecrets, loadPixabayKey } from "./ai/index.ts";
import { createApi } from "./api/app.ts";
import { purgeIdempotency } from "./api/idempotency.ts";
import { Logger } from "./api/logger.ts";
import { createServices, type ServicesOptions } from "./bootstrap.ts";
import type { AppConfig } from "./config.ts";
import { loadSecretValues } from "./secrets.ts";
import { loadWeb } from "./web.ts";

export const ROOT = resolve(import.meta.dir, "../../..");

export interface StartOptions {
  config: AppConfig;
  /** Open database (tests pass an in-memory or temp-file one). */
  database?: AppDatabase;
  webDist?: string | null;
  hostname?: string;
  /** Use 0 for a random free port (tests). */
  port?: number;
  services?: Partial<Omit<ServicesOptions, "config" | "database">>;
  /**
   * True when `config.uploadsDir` is the folder of the `database` passed in (tests); decides whether start-up
   * creates it and purges orphan logos. Default: paired only when the server opened the database itself and
   * both live in the same folder.
   */
  uploadsPaired?: boolean;
}

/** Idle timeout in seconds: the SSE `ping` every 15 s keeps connections well inside it (spike S4). */
export const IDLE_TIMEOUT_SECONDS = 60;

export async function startServer(options: StartOptions) {
  const { config } = options;
  const database = options.database ?? openDatabase(resolve(ROOT, config.databasePath));
  if (!options.database) {
    const pending = await pendingMigrations(database);
    if (pending.length > 0) {
      database.close();
      throw new Error("The database has pending migrations. Stop the server and run: bun run db:migrate");
    }
  }
  // U8 (BR37.2): the two API keys are read here, handed to the providers and to the Logger's scrub list, and kept
  // nowhere else (not in AppConfig). With no key, or the switch off, the assistant simply answers "unavailable".
  const assistantSecrets = loadAssistantSecrets();
  // Dish-edit redesign (NFR1): the Pixabay key lives here and in the Logger's scrub list only.
  const pixabayKey = loadPixabayKey();
  const logger =
    options.services?.logger ??
    new Logger({
      level: config.logLevel,
      secrets: [
        ...loadSecretValues(resolve(ROOT, ".env"), resolve(ROOT, "scripts/public-env.txt")),
        ...assistantSecretValues(assistantSecrets),
        ...(pixabayKey ? [pixabayKey] : []),
      ],
    });
  // Last guard (NFR14.7, NFR14.16): every table, category, dish and ingredient has its full name key before the
  // first request; duplicates stop the start. The names are the manager's operating data, logged so they can be fixed.
  const keys = ensureNameKeys(database);
  if (keys.duplicates.length > 0) {
    logger.error("name_keys.conflict", {
      duplicates: keys.duplicates.map(({ entity, names }) => ({ entity, names })),
    });
    database.close();
    const names = keys.duplicates
      .map((d) => `${d.entity} ${d.names.map((n) => `"${n}"`).join(" and ")}`)
      .join("; ");
    throw new Error(`Duplicate names, rename one of each pair and run db:migrate: ${names}`);
  }
  if (keys.updated > 0) logger.info("name_keys.updated", { updated: keys.updated, byEntity: keys.byEntity });
  // The uploads folder is always resolved against the project root and travels with the database (U2).
  const uploadsDir = resolve(ROOT, config.uploadsDir);
  const providers = options.services?.providers ?? buildProviders(config.assistant, assistantSecrets);
  const services = createServices({
    pixabay: { apiKey: pixabayKey },
    ...options.services,
    config: { ...config, uploadsDir },
    database,
    logger,
    providers,
  });
  // Pairing (infrastructure-specification.md): the folder is created and orphan logos are purged only when it
  // is the folder that belongs to THIS database: both in the same folder when the server opened the database
  // itself, or when the caller says so. A test that hands over its own database and a temp folder passes
  // `uploadsPaired: true`; with no flag nothing on disk is created or deleted at start-up.
  const dbFolder = dirname(resolve(ROOT, config.databasePath));
  const paired = options.uploadsPaired ?? (!options.database && dbFolder === dirname(uploadsDir));
  if (paired) {
    mkdirSync(uploadsDir, { recursive: true });
    const warn = (m: string) => logger.warn(m);
    for (const [prefix, removed] of [
      ["logo", shopProfile.purgeOrphanLogos(database.db, uploadsDir, warn)],
      ["dish", menuCatalog.purgeOrphanDishImages(database.db, uploadsDir, warn)],
      ["category", menuCatalog.purgeOrphanCategoryImages(database.db, uploadsDir, warn)],
      ["ingredient", menuCatalog.purgeOrphanIngredientImages(database.db, uploadsDir, warn)],
      ["avatar", purgeOrphanAvatars(database.db, uploadsDir, warn)],
    ] as const)
      if (removed.length > 0) logger.info("uploads.purged", { prefix, count: removed.length });
  }
  const webDist = options.webDist === undefined ? resolve(ROOT, "apps/web/dist") : options.webDist;
  const web = webDist ? await loadWeb(webDist) : null;
  const api = createApi(services, { web });

  purgeIdempotency(services);
  const purgeTimer = setInterval(() => purgeIdempotency(services), 60 * 60 * 1000);
  purgeTimer.unref?.();
  services.realtime.start();

  const server = Bun.serve({
    port: options.port ?? config.port,
    hostname: options.hostname ?? "127.0.0.1",
    idleTimeout: IDLE_TIMEOUT_SECONDS,
    // Last line of defence: Bun answers a larger body with a bare 413. Below it, the ApiLayer enforces the
    // limit of each route (64 KB by default, the logo route 2 MB + 64 KB) and returns the error envelope.
    maxRequestBodySize: HARD_BODY_CAP,
    fetch: (request) => api.handle(request),
  });
  logger.info("config.recommendations", { enabled: config.recommendationsEnabled });
  // Names of the providers only, never a key (BR37.2).
  logger.info("config.assistant", {
    enabled: config.assistant.enabled,
    providers: providers.map((p) => p.id),
  });
  logger.info("server.start", { port: server.port, web: web !== null });

  return {
    server,
    api,
    services,
    async stop() {
      clearInterval(purgeTimer);
      services.realtime.stop();
      await server.stop(true);
      database.close();
    },
  };
}
