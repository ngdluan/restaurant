// bun run dev — development mode with hot reload: the API server restarts on file changes (bun --watch) and the
// web app runs under vite dev (HMR). Production uses `bun run build` then `bun run start`; see docs/running.md.
import { resolve } from "node:path";
import { loadConfig } from "../apps/server/src/config.ts";
import { fail, port, ROOT, serverIsRunning } from "./lib/env.ts";

export const VITE_PORT = 5173;

/** Existing allowed origins plus the vite dev origins, without duplicates. */
export function devOrigins(allowed: readonly string[], vitePort: number = VITE_PORT): string[] {
  return [...new Set([...allowed, `http://localhost:${vitePort}`, `http://127.0.0.1:${vitePort}`])];
}

async function main(): Promise<void> {
  const apiPort = port();
  if (await serverIsRunning(apiPort))
    fail(`something already answers on port ${apiPort}; stop the running server (Ctrl+C) first`);

  let allowedOrigins: string[];
  try {
    allowedOrigins = loadConfig().allowedOrigins;
  } catch (error) {
    fail(error instanceof Error ? error.message : "invalid configuration");
  }

  const server = Bun.spawn(["bun", "--watch", "run", "apps/server/src/main.ts"], {
    cwd: ROOT,
    env: { ...process.env, ALLOWED_ORIGINS: devOrigins(allowedOrigins).join(",") },
    stdout: "inherit",
    stderr: "inherit",
  });
  const web = Bun.spawn(["bun", "--bun", "vite", "dev", "--port", String(VITE_PORT), "--strictPort"], {
    cwd: resolve(ROOT, "apps/web"),
    stdout: "inherit",
    stderr: "inherit",
  });
  const children = [server, web];

  let stopping = false;
  function stopAll(code: number): never {
    stopping = true;
    for (const c of children) c.kill();
    process.exit(code);
  }
  process.on("SIGINT", () => stopAll(0));
  process.on("SIGTERM", () => stopAll(0));

  for (const [name, child] of [
    ["server", server],
    ["web", web],
  ] as const) {
    void child.exited.then((code) => {
      if (stopping) return;
      console.error(`dev: ${name} exited (code ${code}); stopping the other process`);
      stopAll(code || 1);
    });
  }

  console.log(`dev: web http://localhost:${VITE_PORT} (hot reload), API http://localhost:${apiPort}`);
}

if (import.meta.main) await main();
