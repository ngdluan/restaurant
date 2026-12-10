// bun scripts/scan-secrets.ts — last step of `bun run verify` (NFR14.3). Fails when:
//  - a secret VALUE from .env (any variable not listed in scripts/public-env.txt, 8+ characters) appears in the
//    build output (apps/web/dist) or in a changed / untracked file;
//  - a `.env` file is staged for commit.
// It prints file paths and variable NAMES only, never a value.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadSecretValues, readEnvNames, readPublicNames } from "../apps/server/src/secrets.ts";
import { ROOT } from "./lib/env.ts";

export interface ScanInput {
  root: string;
  /** Variable name -> value (normally process.env, loaded from .env by Bun). */
  env: Record<string, string | undefined>;
  envFile: string;
  publicFile: string;
  /** Directories scanned recursively (build output). */
  buildDirs: string[];
  /** Files scanned, relative to root (changed and untracked files). */
  files: string[];
  /** Paths staged for commit, relative to root. */
  staged: string[];
}

export interface ScanResult {
  ok: boolean;
  /** `file` and the NAME of the variable whose value was found. */
  findings: { file: string; name: string }[];
  stagedEnv: string[];
}

const MAX_BYTES = 2_000_000;

function* walk(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

function isEnvFile(path: string): boolean {
  const name = path.split("/").pop() ?? "";
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
}

export function scanSecrets(input: ScanInput): ScanResult {
  const pub = new Set(readPublicNames(input.publicFile));
  const secrets: { name: string; value: string }[] = [];
  for (const name of readEnvNames(input.envFile)) {
    if (pub.has(name)) continue;
    const value = input.env[name];
    if (typeof value === "string" && value.length >= 8) secrets.push({ name, value });
  }

  const candidates = [
    ...input.buildDirs.flatMap((d) => [...walk(d)]),
    ...input.files.map((f) => resolve(input.root, f)),
  ];
  const findings: ScanResult["findings"] = [];
  for (const file of new Set(candidates)) {
    if (isEnvFile(file) || !existsSync(file)) continue;
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > MAX_BYTES) continue;
    const text = readFileSync(file, "latin1");
    for (const s of secrets) {
      if (text.includes(s.value))
        findings.push({
          file: file.startsWith(input.root) ? file.slice(input.root.length + 1) : file,
          name: s.name,
        });
    }
  }
  const stagedEnv = input.staged.filter(isEnvFile);
  return { ok: findings.length === 0 && stagedEnv.length === 0, findings, stagedEnv };
}

function git(args: string[]): string[] {
  const out = Bun.spawnSync(["git", ...args], { cwd: ROOT });
  if (out.exitCode !== 0) return [];
  return out.stdout
    .toString()
    .split("\n")
    .filter((l) => l.length > 0);
}

if (import.meta.main) {
  const result = scanSecrets({
    root: ROOT,
    env: process.env,
    envFile: resolve(ROOT, ".env"),
    publicFile: resolve(ROOT, "scripts/public-env.txt"),
    buildDirs: [resolve(ROOT, "apps/web/dist")],
    files: [
      ...git(["ls-files", "-m", "-o", "--exclude-standard"]),
      ...git(["diff", "--cached", "--name-only"]),
    ],
    staged: git(["diff", "--cached", "--name-only"]),
  });
  const known = loadSecretValues(resolve(ROOT, ".env"), resolve(ROOT, "scripts/public-env.txt")).length;
  for (const f of result.findings) console.error(`scan-secrets: value of ${f.name} found in ${f.file}`);
  for (const f of result.stagedEnv)
    console.error(`scan-secrets: ${f} is staged; unstage it (git restore --staged ${f})`);
  if (!result.ok) process.exit(1);
  console.log(`scan-secrets: ok (${known} secret value${known === 1 ? "" : "s"} checked)`);
}
