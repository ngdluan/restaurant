// Entry point: `bun run dev` / `bun run demo`. Bun loads `.env` from the working directory.
import { ConfigError, loadConfig } from "./config.ts";
import { startServer } from "./server.ts";

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    // Variable NAMES only, never values (NFR14.3).
    console.error(`Cannot start: ${error.problems.join("; ")}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
  throw error;
}

try {
  const running = await startServer({ config });
  const stop = () => {
    void running.stop().then(() => process.exit(0));
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
} catch (error) {
  console.error(`Cannot start: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exit(1);
}
