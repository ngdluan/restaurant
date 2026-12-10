## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - ./apps/server/src/config.ts
  - ./apps/server/src/api/routes.ts (join URL helper and session routes)
  - ./apps/server/src/main.ts, ./apps/server/src/web.ts
  - ./scripts/demo.ts, ./scripts/lib/env.ts, ./scripts/public-env.txt
  - ./apps/web/src/components/waiter/InviteQrDialog.tsx, ./apps/web/src/lib/join-store.ts
  - ./.env.example, ./.env (variable names and set/empty state only), ./docs/RUNNING-AND-MANUAL-TESTING.md (env table)
  - ./package.json, ./apps/*/package.json, ./biome.json, ./bunfig.toml
- **Skimmed only** (directory granularity, file lists and headers):
  - ./apps/server/src/ (api, ai, realtime), ./apps/server/test/
  - ./apps/web/src/ (components, routes, lib, realtime), ./apps/web/test/
  - ./packages/contracts/, ./packages/core/, ./packages/db/, ./packages/ui/
  - ./scripts/ (other scripts), ./spikes/, ./docs/
- **Left out**: ./node_modules/, ./apps/web/dist/ (build output, only a grep hit seen), ./data/ and ./logs/ (runtime), lock files content; AI-DLC install (.claude/, aidlc/, etc.)

### Packages Found
- @app/server (apps/server) — app — TypeScript — Elysia HTTP API, SSE, static web host, config
- @app/web (apps/web) — app — TypeScript/React — TanStack Start SPA/SSR for guest, waiter, kitchen, admin
- @app/contracts (packages/contracts) — library — TypeScript — TypeBox schemas, events, roles
- @app/core (packages/core) — library — TypeScript — domain logic by bounded context
- @app/db (packages/db) — library — TypeScript — Drizzle schema, SQLite migrations
- @app/ui (packages/ui) — library — TypeScript/React — shared components, theme
- scripts — tooling — TypeScript — demo, seed, migrate, load, secret scan
- spikes — throwaway — TypeScript — S1-S4 feasibility spikes

### Build System
- **Type**: Bun workspaces + Turborepo; Vite for web
- **Config Files**: package.json, turbo.json, bunfig.toml, tsconfig.base.json, biome.json, packages/db/drizzle.config.ts
- **Build Dependencies**: server -> core, db, contracts; web -> contracts, ui; core -> contracts, db

### APIs Discovered
- REST over Elysia under `/api` — apps/server/src/api/{routes,menu-routes,ai-routes}.ts — about 59 route definitions
- SSE — `/realtime/stream` and `/realtime/snapshot`
- Static web + SSR handler on the same port — apps/server/src/web.ts

### Frameworks & Libraries
- Elysia 1.4.32 — HTTP server
- drizzle-orm 0.45.4 — SQLite ORM
- @sinclair/typebox 0.34.52 — schemas
- @google/adk 2.5.0 — AI assistant
- React 19.3.1, TanStack Router/Start, Tailwind 4.3.5, Vite 8.4.2
- qrcode 1.5.4 — QR image generated in the browser from `joinUrl`

### Test Coverage
- **Test Directories**: apps/server/test (43 entries incl. e2e/), apps/web/test, packages/*/test, scripts/test
- **Test Frameworks**: bun test
- **Coverage Config**: absent (deliberate team choice, no floor)

### Code Quality Indicators
- **Linting**: Biome (biome.json), TypeScript strict `tsc --noEmit`
- **CI/CD**: none (no .github); local `bun run verify`
- **Documentation**: docs/RUNNING-AND-MANUAL-TESTING.md, spikes/RESULTS.md; good header comments in source

### Technical Debt Signals
- Server binds 127.0.0.1 only (apps/server/src/server.ts:109), so reaching it from a phone always needs a tunnel.
- Silent fallback to localhost in `joinBaseUrl` (apps/server/src/config.ts:145-147) with no warning at startup.
- Stored join link in sessionStorage is reused until `expiresAt` (apps/web/src/lib/join-store.ts, InviteQrDialog.tsx), so a link built with a bad base stays shown.

## Handoff Summary
- **Intent-relevant finding**: The QR join URL is built server-side only. `joinBaseUrl(config)` (apps/server/src/config.ts:145-147) returns `config.publicBaseUrl ?? http://localhost:${config.port}`. `publicBaseUrl` is `PUBLIC_BASE_URL` normalised to an origin, or `null` when empty (config.ts:122). The helper `joinUrl(code)` in apps/server/src/api/routes.ts:45 is used at three places: `replayWithNewCode` (line ~56, idempotent replay), "open session" response (line ~400) and `POST /sessions/{sessionId}/join-codes` (line ~422). The web only draws the QR from the returned `joinUrl` with `QRCode.toDataURL` (InviteQrDialog.tsx:46, _staff.m2.$sessionId.tsx:31, _guest.c7.tsx:26) and never builds a host itself. No other hardcoded localhost in production code: only `scripts/demo.ts` (log line and 127.0.0.1 health check), `scripts/load-demo.ts` (default base URL), `apps/web/vite.config.ts` dev proxy, and tests (tests assert `joinUrl` starts with `http://localhost:3000/join/`, apps/server/test/sessions.test.ts:43). Docs: `.env.example` line 7 says "empty = localhost only"; docs/RUNNING-AND-MANUAL-TESTING.md line 47 says empty means the QR link works on this machine only, and line 152 says to set `PUBLIC_BASE_URL=https://<hostname>` for the tunnel. The local `.env` has `PUBLIC_BASE_URL` set to an https URL and `TUNNEL_NAME` set (values not printed), so the observed localhost link points to the server being started without that `.env` loaded, or a stale stored link, or the tunnel not running; the code fallback is the only place producing localhost.
- **Risks / follow-up**: Tests pin the localhost fallback (sessions.test.ts:43, config tests), so a fix must update them. `PUBLIC_BASE_URL` is also an allowed origin (config.ts:125) and is passed by scripts/demo.ts into `ALLOWED_ORIGINS`; keep that unchanged. `bun run dev` uses `--env-file=.env`, but running `bun apps/server/src/main.ts` from another cwd does not load it. The fallback is reachable only when the variable is empty, so options for the fix include a startup warning, deriving the base from the request Host/Origin, or refusing localhost; that decision is for the next stage.
