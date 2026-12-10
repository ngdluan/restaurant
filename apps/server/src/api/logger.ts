// The only module that writes to stdout: one JSON line per entry (NFR14.4).
// Redacts by key name and by secret value from .env (NFR7.3).

export type Level = "debug" | "info" | "warn" | "error";
const LEVEL_RANK: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const REDACT_KEYS = new Set([
  "password",
  "token",
  "cookie",
  "code",
  "idempotencykey",
  "authorization",
  "set-cookie",
]);
const REDACT_SUFFIX = /(Key|Secret|Password)$/;
export const REDACTED = "[redacted]";

export type LogSink = (line: string) => void;

export interface LoggerOptions {
  level?: Level;
  /** Secret VALUES to scrub from any string (loaded from .env minus public variables). */
  secrets?: string[];
  sink?: LogSink;
}

export class Logger {
  private readonly rank: number;
  private readonly secrets: string[];
  private readonly sink: LogSink;

  constructor(options: LoggerOptions = {}) {
    this.rank = LEVEL_RANK[options.level ?? "info"];
    // Long secrets first so overlapping values are fully replaced; ignore short values (scan-secrets rule).
    this.secrets = (options.secrets ?? []).filter((s) => s.length >= 8).sort((a, b) => b.length - a.length);
    this.sink = options.sink ?? ((line) => process.stdout.write(`${line}\n`));
  }

  log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
    if (LEVEL_RANK[level] < this.rank) return;
    const entry = this.redact({ time: new Date().toISOString(), level, msg, ...fields }) as Record<
      string,
      unknown
    >;
    this.sink(JSON.stringify(entry));
  }

  debug(msg: string, fields?: Record<string, unknown>): void {
    this.log("debug", msg, fields);
  }
  info(msg: string, fields?: Record<string, unknown>): void {
    this.log("info", msg, fields);
  }
  warn(msg: string, fields?: Record<string, unknown>): void {
    this.log("warn", msg, fields);
  }
  error(msg: string, fields?: Record<string, unknown>): void {
    this.log("error", msg, fields);
  }

  private scrub(value: string): string {
    let out = value;
    for (const secret of this.secrets) if (out.includes(secret)) out = out.split(secret).join(REDACTED);
    return out;
  }

  private redact(value: unknown, key?: string): unknown {
    if (key !== undefined && (REDACT_KEYS.has(key.toLowerCase()) || REDACT_SUFFIX.test(key))) return REDACTED;
    if (typeof value === "string") return this.scrub(value);
    if (Array.isArray(value)) return value.map((v) => this.redact(v));
    if (value instanceof Error) return this.scrub(value.message);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) out[k] = this.redact(v, k);
      return out;
    }
    return value;
  }
}

/** Secret values = every .env value except the public variables (same rule as scan-secrets). */
export function secretValuesFromEnv(
  env: Record<string, string | undefined>,
  publicNames: string[],
): string[] {
  const pub = new Set(publicNames);
  return Object.entries(env)
    .filter(([name, value]) => !pub.has(name) && typeof value === "string" && value.length >= 8)
    .map(([, value]) => value as string);
}
