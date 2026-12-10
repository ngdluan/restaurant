<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T09:00:00Z — `tableNameKey` (NFC + trim + lower-case "vi") is in `@app/db` (`packages/db/src/table-name-key.ts`), not in core: `@app/db` cannot depend on core, and the migration helpers need it. `packages/core/src/floor-plan/name-key.ts` wraps it.
- 2026-12-09T09:05:00Z — the TypeBox body schemas in `@app/contracts` are looser than the domain limits (for example username 1-80 raw, table name 1-60): core validates after trim and lower-casing and returns per-field 400s. The plan had the schema itself match `^[a-z0-9._]{3,40}$`; that would reject " Floor.One " before normalisation.
- 2026-12-09T09:10:00Z — root `test` script gained `packages/contracts/test` and `packages/ui/test`; `apps/web/tsconfig.json` and `packages/ui/tsconfig.json` now include `test/**/*.tsx`.
- 2026-12-09T09:15:00Z — U1 test fixtures, `connection.test.ts` and `demo-setup/seed.ts` now set `nameKey` (the new unique index on `name_key` would otherwise collide on the default `''`).
- 2026-12-09T09:20:00Z — `Tx.afterCommit` callbacks added to `@app/db` `writeTx` (runs after commit and after events, truncated on savepoint rollback) so that the old logo file is deleted only after the new row is committed.
- 2026-12-09T09:25:00Z — `openSession` reads the used session letters from the part of the label after the last "-" so a renamed table (label `Window-A` on a table once named `1`) still gets the next free letter.
- 2026-12-09T09:30:00Z — password hashing (argon2id) runs in the route `prepare` step, not in `write`, because the body of `writeTx` is synchronous. Admin-log info travels from `write` to the ApiLayer in `RouteResult.adminAction` and is logged only after the commit.
- 2026-12-09T09:35:00Z — `migrateWithBackup` gained an optional `backupDir` argument (tests); `purgeOrphanLogos` runs at start-up only when the uploads folder is paired with the database (`uploadsPaired`, default true only when the server opened the database itself and both are in the same folder).
- 2026-12-09T09:40:00Z — `CHANNEL_ROLES` and `channelKind` live in `@app/contracts/roles` and `canSubscribe` uses them; `isStaffSessionValid` was removed from the Realtime deps: the heartbeat now makes one joined query on `staff_session` + `staff_account` per beat.
- 2026-12-09T09:45:00Z — web tests: no DOM library is installed and nothing was added; tests render with `react-dom/server` `renderToStaticMarkup`, or walk element trees (packages/ui), and the screens are split into a pure view component plus a thin stateful route.
- 2026-12-09T09:50:00Z — the theme and shop read are a client `ShopProvider` in `__root.tsx` (one `GET /shop` per page load through a shared promise, CSS variable `--color-primary` set on `<html>`), not a TanStack root loader: an SSR loader would need the server's own origin inside the render. Consequence: the first paint uses the default colour and "My Restaurant" until the read answers.
- 2026-12-09T09:55:00Z — M1 was not changed: it already reads `GET /tables` when it opens and on each staff-channel change, and the server hides archived tables. Tables get no realtime event, so a rename shows on the next reload of M1.
- 2026-12-09T10:00:00Z — `scripts/latency-report.ts` was not run: it needs a demo log produced by a real demo run, and the brief forbids running the demo against real data. Left for the person.
- 2026-12-09T10:05:00Z — `bun run lint` (Biome) reformatted 38 files with `biome check --write` (the project's own `format` script), including U1 files; behaviour unchanged, U1 tests stay green.

- 2026-12-09T03:40:00Z — sau review: POST /admin/accounts đặt idempotency: false (reliability-design.md mục 4 ban đầu để giữ khóa). Lý do: requestHash là SHA-256 không muối của thân chứa mật khẩu, lưu 24 giờ trong idempotency_record, đoán mật khẩu offline được. Gửi lại cùng yêu cầu nay trả 409 USERNAME_TAKEN thay vì 201 lặp; admin-routes.test.ts kiểm bảng không có bản ghi.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T10:10:00Z — RESOLVED (NFR Design open question): `readLimited` can consume `request.body` before Elysia parses it, because the routes are registered with `parse: "none"`; `apps/server/test/body-limit.test.ts` proves a chunked body is cut and cancelled at the limit, and `admin-routes.test.ts` uploads a logo through the same path.
- 2026-12-09T10:15:00Z — operational notes: (1) copy `data/uploads/` together with the SQLite file when backing up or restoring; the migration backup (`VACUUM INTO`) holds the database only. (2) order of an update: stop the server, back up the database and `data/uploads/`, `bun run db:migrate` (checks duplicate table names first and stops before any change, then backs up, migrates, fills the name keys), start the server. (3) rolling back past migration 0001 means restoring the database backup from before the migration; the uploads folder can stay (orphan logos are purged at the next start).
- 2026-12-09T10:20:00Z — the A1 role list and row actions in the web app mirror the server rule for display only (`apps/web/src/lib/account-rules.ts`); the server decides, and a 403 shows "You don't have access".
