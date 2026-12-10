import { existsSync, readFileSync } from "node:fs";

/** Names listed in scripts/public-env.txt (one per line, `#` comments): safe to show, never scrubbed. */
export function readPublicNames(file: string): string[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.replace(/#.*/, "").trim())
    .filter((line) => line.length > 0);
}

/** Variable NAMES declared in a .env file (values are read from process.env, where Bun has loaded them). */
export function readEnvNames(file: string): string[] {
  if (!existsSync(file)) return [];
  const names: string[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (match?.[1]) names.push(match[1]);
  }
  return names;
}

/** Secret VALUES = every .env variable except the public ones, 8+ characters (same rule as scan-secrets). */
export function loadSecretValues(
  envFile: string,
  publicFile: string,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const pub = new Set(readPublicNames(publicFile));
  const values: string[] = [];
  for (const name of readEnvNames(envFile)) {
    const value = env[name];
    if (!pub.has(name) && typeof value === "string" && value.length >= 8) values.push(value);
  }
  return values;
}
