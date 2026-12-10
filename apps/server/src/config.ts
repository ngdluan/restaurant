// Server configuration read once from the environment (.env). Only apps/server imports this file.
// Missing required variables stop the process and print the variable NAMES only, never values (NFR14.3, NFR7.1).

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface AppConfig {
  port: number;
  databasePath: string;
  /** Logo (and later dish image) files; always paired with the database (infrastructure-specification.md). */
  uploadsDir: string;
  publicBaseUrl: string | null;
  allowedOrigins: string[];
  tunnelName: string | null;
  logLevel: LogLevel;
  /** U7 (BR29.3): false makes both recommendation routes answer an empty list; ordering is unaffected. */
  recommendationsEnabled: boolean;
  /**
   * U8 (BR30.5, BR37.2): the AI assistant switch and the two model names. The API KEYS are NOT here: AppConfig can be
   * printed or serialised, so the keys are read separately from the environment (ai/index.ts) and never stored.
   */
  assistant: { enabled: boolean; deepseekModel: string; googleModel: string };
}

export const DEFAULT_DEEPSEEK_MODEL = "deepseek-chat";
export const DEFAULT_GOOGLE_MODEL = "gemini-2.5-flash";

type Env = Record<string, string | undefined>;

interface VarSpec {
  name: string;
  required: boolean;
  validate?: (value: string) => boolean;
  hint?: string;
}

const LOG_LEVELS: readonly LogLevel[] = ["debug", "info", "warn", "error"];

export const CONFIG_VARS: readonly VarSpec[] = [
  { name: "PORT", required: false, validate: (v) => /^\d{2,5}$/.test(v), hint: "a port number" },
  { name: "DATABASE_PATH", required: false },
  { name: "UPLOADS_DIR", required: false },
  {
    name: "PUBLIC_BASE_URL",
    required: false,
    validate: isHttpUrl,
    hint: "an http(s) URL without trailing path",
  },
  {
    name: "ALLOWED_ORIGINS",
    required: true,
    validate: (v) => splitList(v).every(isHttpUrl),
    hint: "comma-separated origins",
  },
  { name: "TUNNEL_NAME", required: false },
  {
    name: "LOG_LEVEL",
    required: false,
    validate: (v) => (LOG_LEVELS as readonly string[]).includes(v),
    hint: LOG_LEVELS.join("|"),
  },
  {
    name: "RECOMMENDATIONS_ENABLED",
    required: false,
    validate: (v) => v.toLowerCase() === "true" || v.toLowerCase() === "false",
    hint: "true or false",
  },
  {
    name: "ASSISTANT_ENABLED",
    required: false,
    validate: (v) => v.toLowerCase() === "true" || v.toLowerCase() === "false",
    hint: "true or false",
  },
  {
    name: "DEEPSEEK_MODEL",
    required: false,
    validate: (v) => /^[\w.:-]{1,80}$/.test(v),
    hint: "a model name",
  },
  { name: "GOOGLE_MODEL", required: false, validate: (v) => /^[\w.:-]{1,80}$/.test(v), hint: "a model name" },
];

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration: ${problems.join("; ")}`);
    this.name = "ConfigError";
  }
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normaliseOrigin(value: string): string {
  return new URL(value).origin;
}

/** Parse and validate the environment. Throws ConfigError naming every bad variable (names only). */
export function loadConfig(env: Env = process.env): AppConfig {
  const problems: string[] = [];
  for (const spec of CONFIG_VARS) {
    const raw = env[spec.name]?.trim() ?? "";
    if (raw === "") {
      if (spec.required) problems.push(`${spec.name} is not set`);
      continue;
    }
    if (spec.validate && !spec.validate(raw)) problems.push(`${spec.name} must be ${spec.hint ?? "valid"}`);
  }
  if (problems.length > 0) throw new ConfigError(problems);

  const publicBaseUrl = env.PUBLIC_BASE_URL?.trim() ? normaliseOrigin(env.PUBLIC_BASE_URL.trim()) : null;
  const origins = new Set(splitList(env.ALLOWED_ORIGINS ?? "").map(normaliseOrigin));
  // The tunnel URL is always an allowed origin (infrastructure-specification.md).
  if (publicBaseUrl) origins.add(publicBaseUrl);

  return {
    port: env.PORT?.trim() ? Number(env.PORT) : 3000,
    databasePath: env.DATABASE_PATH?.trim() || "data/app.db",
    uploadsDir: env.UPLOADS_DIR?.trim() || "data/uploads",
    publicBaseUrl,
    allowedOrigins: [...origins],
    tunnelName: env.TUNNEL_NAME?.trim() || null,
    logLevel: (env.LOG_LEVEL?.trim() as LogLevel | undefined) || "info",
    recommendationsEnabled: env.RECOMMENDATIONS_ENABLED?.trim().toLowerCase() !== "false",
    assistant: {
      enabled: env.ASSISTANT_ENABLED?.trim().toLowerCase() !== "false",
      deepseekModel: env.DEEPSEEK_MODEL?.trim() || DEFAULT_DEEPSEEK_MODEL,
      googleModel: env.GOOGLE_MODEL?.trim() || DEFAULT_GOOGLE_MODEL,
    },
  };
}

/** Base URL used to build QR join links: the tunnel URL, or localhost when there is no tunnel. */
export function joinBaseUrl(config: AppConfig): string {
  return config.publicBaseUrl ?? `http://localhost:${config.port}`;
}
