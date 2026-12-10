// Shared helpers for operations scripts. Bun loads .env from the working directory automatically.
import { resolve } from "node:path";

export const ROOT = resolve(import.meta.dir, "../..");

export function databasePath(): string {
  return resolve(ROOT, process.env.DATABASE_PATH?.trim() || "data/app.db");
}

export function port(): number {
  return Number(process.env.PORT?.trim() || 3000);
}

/** True when something answers on the server port (server still running). */
export async function serverIsRunning(p: number = port()): Promise<boolean> {
  try {
    await fetch(`http://127.0.0.1:${p}/health`, { signal: AbortSignal.timeout(1000) });
    return true;
  } catch {
    return false;
  }
}

export function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

/** UTC timestamp safe for file names, to the millisecond. */
export function fileStamp(date: Date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, "-");
}
