// bun run demo — start the demo on this machine (cicd-pipeline.md): check .env, migrate (with backup only when a
// migration is pending), build the web app if needed, start cloudflared when TUNNEL_NAME is set, start the server,
// check /health every 30 s, and tee the server output to logs/demo-<time>.log (10 newest kept).
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadConfig } from "../apps/server/src/config.ts";
import { migrateAndEnsureKeys } from "./db-migrate.ts";
import { databasePath, fail, fileStamp, ROOT, serverIsRunning } from "./lib/env.ts";

const LOG_DIR = resolve(ROOT, "logs");
const KEEP_LOGS = 10;

function pruneLogs(): void {
  if (!existsSync(LOG_DIR)) return;
  const files = readdirSync(LOG_DIR)
    .filter((f) => /^demo-.*\.log$/.test(f))
    .sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP_LOGS))) rmSync(join(LOG_DIR, f));
}

if (await serverIsRunning()) fail("the server is already running; stop it (Ctrl+C) first");

// 1. required variables (names only in messages)
if (!existsSync(resolve(ROOT, ".env")))
  fail("no .env file; run: cp .env.example .env, fill it in, then bun run seed");
let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (error) {
  fail(error instanceof Error ? error.message : "invalid configuration");
}

console.log(
  `demo: recommendations ${config.recommendationsEnabled ? "on" : "off"} (RECOMMENDATIONS_ENABLED; statistics only, no AI)`,
);

// U8: which assistant providers are configured, by NAME only; a key value is never printed (BR37.2).
const providerNames = [
  process.env.DEEPSEEK_API_KEY?.trim() ? "deepseek" : null,
  process.env.GOOGLE_AI_STUDIO_API_KEY?.trim() ? "google" : null,
].filter((n): n is string => n !== null);
console.log(
  `demo: assistant ${config.assistant.enabled ? "on" : "off"} (ASSISTANT_ENABLED), providers: ${providerNames.length ? providerNames.join(", ") : "none (the assistant will answer unavailable; ordering is unaffected)"}`,
);

// U6 (NFR8.27): the checkout sample is table 2 of `bun run seed -- --sample-orders` (items in every status, a Take
// away item, a pending cancel request); `bun scripts/load-demo.ts` runs the empty, Take away and Cancel checkouts.
console.log(
  "demo: checkout sample: table 2 from the seed sample has unserved items and a pending cancel request",
);

// 2. migrate
try {
  // `ensureNameKeys` runs even when no migration is pending (a failure stops the demo before the server);
  // it prints the `name_keys.updated` / `name_keys.conflict` JSON line itself.
  const { applied, backup } = await migrateAndEnsureKeys(databasePath());
  console.log(
    applied.length
      ? `demo: migrated ${applied.join(", ")}${backup ? ` (backup ${backup})` : ""}`
      : "demo: database is up to date",
  );
} catch (error) {
  fail(`migration failed: ${error instanceof Error ? error.message : String(error)}`);
}

// 3. build the web app when missing
if (!existsSync(resolve(ROOT, "apps/web/dist/server/server.js"))) {
  console.log("demo: building the web app...");
  const build = Bun.spawnSync(["bun", "--bun", "run", "build"], {
    cwd: resolve(ROOT, "apps/web"),
    stdout: "inherit",
    stderr: "inherit",
  });
  if (build.exitCode !== 0) fail("web build failed");
}

// 4. tunnel (the named tunnel is configured outside the repo; nothing is created here)
const children: Bun.Subprocess[] = [];
const tunnelName = process.env.TUNNEL_NAME?.trim();
if (tunnelName) {
  const tunnel = Bun.spawn(["cloudflared", "tunnel", "run", tunnelName], {
    stdout: "inherit",
    stderr: "inherit",
  });
  children.push(tunnel);
  void tunnel.exited.then((code) => {
    if (!shuttingDown)
      console.error(
        `\x1b[31mdemo: cloudflared exited (code ${code}); guests cannot reach the demo. Restart it.\x1b[0m`,
      );
  });
}

// 5. the server, allowing the public URL as an origin
const publicUrl = process.env.PUBLIC_BASE_URL?.trim();
const origins = [...config.allowedOrigins, ...(publicUrl ? [publicUrl] : [])];
mkdirSync(LOG_DIR, { recursive: true });
pruneLogs();
const logFile = join(LOG_DIR, `demo-${fileStamp()}.log`);
const log = createWriteStream(logFile, { flags: "a" });
const server = Bun.spawn(["bun", "run", "apps/server/src/main.ts"], {
  cwd: ROOT,
  env: { ...process.env, ALLOWED_ORIGINS: [...new Set(origins)].join(",") },
  stdout: "pipe",
  stderr: "pipe",
});
children.push(server);
let shuttingDown = false;
async function pipe(stream: ReadableStream<Uint8Array>, out: NodeJS.WriteStream): Promise<void> {
  const decoder = new TextDecoder();
  for await (const chunk of stream) {
    const text = decoder.decode(chunk);
    out.write(text);
    log.write(text);
  }
}
void pipe(server.stdout as ReadableStream<Uint8Array>, process.stdout);
void pipe(server.stderr as ReadableStream<Uint8Array>, process.stderr);
void server.exited.then((code) => {
  if (!shuttingDown) {
    console.error(`demo: server exited (code ${code})`);
    process.exit(code || 1);
  }
});

function stopAll(): void {
  shuttingDown = true;
  for (const c of children) c.kill();
  log.end();
  process.exit(0);
}
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);

// 6. wait for /health, print the URL, then keep checking every 30 s
async function health(): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${config.port}/health`, { signal: AbortSignal.timeout(3000) });
    return res.status === 200;
  } catch {
    return false;
  }
}
let up = false;
for (let i = 0; i < 40 && !up; i++) {
  up = await health();
  if (!up) await Bun.sleep(250);
}
if (!up) fail("the server did not become healthy");
console.log(
  `demo: ready on http://localhost:${config.port}${publicUrl ? ` and ${publicUrl}` : ""}; log ${logFile}`,
);
setInterval(async () => {
  if (!(await health())) console.error("\x1b[31mdemo: /health failed\x1b[0m");
}, 30_000);
