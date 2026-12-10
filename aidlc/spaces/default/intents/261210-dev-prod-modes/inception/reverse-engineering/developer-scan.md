## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - package.json
  - apps/server/package.json
  - apps/web/package.json
  - apps/server/src/main.ts
  - apps/server/src/server.ts
  - apps/server/src/web.ts
  - apps/server/src/config.ts
  - apps/server/src/bootstrap.ts
- **Skimmed only**:
  - apps/server/src/api/app.ts (web catch-all, origin check)
  - apps/server/src/api/, apps/server/src/ai/, apps/server/src/realtime/ (listed, not read)
  - apps/web/src/ (listed; kitchen board covered by the previous store)
  - scripts/ (db-migrate.ts, demo.ts, lib/env.ts read for the run/migrate flow; the rest listed)
  - packages/db/ (package.json, drizzle.config.ts, drizzle/ listing)
  - apps/web/vite.config.ts, bunfig.toml, turbo.json, .env.example, .gitignore, docs/RUNNING-AND-MANUAL-TESTING.md (grep)
  - packages/contracts/, packages/core/, packages/ui/, apps/server/test/, apps/web/test/, test/, spikes/, docs/
- **Left out**: node_modules/, .turbo/, apps/web/dist/, data/ (SQLite files), backups/, bun.lock, .claude/, aidlc/ (AI-DLC install)

### Packages Found
- table-ordering-demo (root) — workspace root — TypeScript — scripts for lint/test/build/dev/demo/db
- @app/server — app — TypeScript — Elysia HTTP, SSE, serves the web build
- @app/web — app — TypeScript — TanStack Start + Vite SSR web app
- @app/db — lib — TypeScript — Drizzle SQLite schema, migrations
- @app/core, @app/contracts, @app/ui — libs

### Build System
- **Type**: Bun workspaces + Turborepo (`turbo run build` runs only packages that define a `build` script; today only @app/web)
- **Config Files**: package.json, turbo.json, bunfig.toml (test only), biome.json, tsconfig.base.json, apps/web/vite.config.ts, packages/db/drizzle.config.ts
- **Build Dependencies**: root `build` -> turbo -> apps/web `bun --bun vite build` -> apps/web/dist/{client,server/server.js}

### APIs Discovered
- REST `/api/*` + `/health` + SSE `/api/realtime/stream` + `GET /uploads/:file` — apps/server/src/api — ~59 routes; web SSR catch-all `*` for GET/HEAD

### Frameworks & Libraries
- Bun 1.4.4 — runtime and package manager
- Elysia 1.4.32 — server
- drizzle-orm 0.45.4 / drizzle-kit 0.31.11 — ORM, migration generation
- Vite 8.4.2, @tanstack/react-start 1.170.1 — web build and dev
- Turbo 2.11.14, Biome 2.6.10, TypeScript 7.0.2

### Test Coverage
- **Test Directories**: apps/server/test, apps/web/test, packages/*/test, scripts/test
- **Test Frameworks**: bun test (bunfig.toml preload test/setup.ts, timeout 10 s)
- **Coverage Config**: absent (deliberate)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `bun run lint`
- **CI/CD**: none (no .github, no Dockerfile, no Procfile)
- **Documentation**: docs/RUNNING-AND-MANUAL-TESTING.md describes run/migrate/update steps

### Technical Debt Signals
- Root `dev` is not a dev mode: package.json line 17 `bun --env-file=.env run apps/server/src/main.ts` runs without `--hot`/`--watch`, and the server loads the web from the prebuilt `apps/web/dist` (apps/server/src/server.ts `webDist` default; web.ts imports `dist/server/server.js` once at start). Editing server or web code needs a manual restart (server) or `bun run build` (web).
- `apps/server` `start` script (`bun run src/main.ts`, no `--env-file`; cwd is apps/server so the root `.env` is not auto-loaded) exists but there is no root `start`.
- Migrations are never run by `build` nor `dev`: server `startServer` refuses to start with pending migrations ("run: bun run db:migrate", server.ts); `db:migrate` (scripts/db-migrate.ts) also refuses while the server is running (`serverIsRunning` on /health), backs up via `VACUUM INTO` to backups/ when pending, then runs `ensureNameKeys`. `bun run demo` migrates, builds web if dist missing, starts cloudflared, spawns the server.
- Web dev exists separately: apps/web `dev` = `bun --bun vite dev` with proxy `/api` -> http://127.0.0.1:3000 (vite.config.ts); Vite serves on its own port (default 5173) while write requests need an Origin listed in `ALLOWED_ORIGINS` (default http://localhost:3000, app.ts originAllowed); `.env` is not loaded by `vite dev` in apps/web beyond VITE_* handling.
- DB file: `DATABASE_PATH` default `data/app.db` resolved against the repo root (server.ts ROOT, scripts/lib/env.ts); uploads at `data/uploads`.
- Server binds 127.0.0.1 only; `Bun.serve` started once, so `--hot` re-evaluation would need care with timers/SSE (`setInterval`, realtime start/stop, `process.on` handlers in main.ts).

## Handoff Summary
- **Intent-relevant finding**: Run/build/migrate are three disconnected paths: `bun run dev` (package.json:17) = server only, no watch, web from stale `apps/web/dist`; `bun run build` (package.json:15) = turbo build of apps/web only, no migrate; `bun run db:migrate` (package.json:19) manual, refuses if server running. The server refuses to boot with pending migrations (apps/server/src/server.ts, pending check when it opens the DB itself).
- **Risks / follow-up**: (1) `bun run dev` hot reload must combine server watch with web (vite dev on another port, needs ALLOWED_ORIGINS to include it, or rebuild dist on change); (2) `db:migrate` refuses while a server runs, so a build-time migrate must run before the server starts and must not collide with a still-running server; (3) `bun --hot`/`--watch` restarts re-run startServer: SSE clients reconnect, `setInterval` and signal handlers must not duplicate; (4) production `start` needs `.env` loading (`--env-file`) since apps/server/package.json `start` does not pass it; (5) migration backups go to backups/ and need DB file at data/app.db before first build; (6) scripts/ and packages/db lie outside the snapshot paths and were read only shallowly.
