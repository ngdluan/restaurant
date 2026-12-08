import { rmSync } from "node:fs";
import { createDatabase } from "../apps/api/src/db";
import { seed } from "../apps/api/src/seed";
const databasePath = "./tests/u1-e2e.sqlite";
for (const suffix of ["", "-wal", "-shm"])
  rmSync(databasePath + suffix, { force: true });
const { db, sqlite } = createDatabase(databasePath);
await seed(db, {
  manager: "test-manager-password",
  kitchen: "test-kitchen-password",
});
sqlite.close();
const env = {
  ...process.env,
  DATABASE_PATH: databasePath,
  SESSION_SECRET: "local-test-secret-for-u1-only-000000000",
  PUBLIC_ORIGIN: "http://127.0.0.1:3000",
  API_PORT: "3001",
};
const api = Bun.spawn(["bun", "apps/api/src/index.ts"], {
  env,
  stdout: "inherit",
  stderr: "inherit",
});
const web = Bun.spawn(
  ["bun", "run", "--cwd", "apps/web", "dev", "--host", "127.0.0.1"],
  { env, stdout: "inherit", stderr: "inherit" },
);
const shutdown = () => {
  api.kill();
  web.kill();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
await Promise.race([api.exited, web.exited]);
shutdown();
