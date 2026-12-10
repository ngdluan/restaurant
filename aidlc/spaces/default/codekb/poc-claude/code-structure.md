# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts` (entry: `loadConfig`, `startServer`, SIGINT/SIGTERM), `server.ts` (mở DB, kiểm migration chờ, `ensureNameKeys`, `loadWeb`, `Bun.serve` 127.0.0.1), `config.ts`, `bootstrap.ts` (`createServices`), `web.ts` (nạp `dist/server/server.js` + file tĩnh `dist/client`), `secrets.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, logger), `ai/` (deepseek, google), `realtime/` |
| apps/server/test | test | 43 mục, gồm `e2e/` (skeleton, admin, menu, shift, web) |
| apps/web | app | `src/routes/` (file-based: `_guest.*`, `_staff.*`, `join.$code.tsx`), `src/components/`, `src/lib/`, `src/realtime/`; `vite.config.ts` (tailwind, tanstackStart, react, proxy `/api`); `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | schemas, events, errors, roles, actor |
| packages/core/src | lib | bounded context: admin, ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog, ordering, recommendations, shared-cart, shop-profile, staff-access, table-sessions, uploads, demo-setup |
| packages/db | lib | `src/schema/*`, `src/ensure-name-keys.ts`, `src/pre-migration-check.ts`, `drizzle/0000..0005` migration, `drizzle.config.ts` |
| packages/ui | lib | components, field, theme.css |
| scripts | tooling | `demo.ts`, `db-migrate.ts` (`migrateWithBackup`, `ensureKeys`, `migrateAndEnsureKeys`), `lib/env.ts` (`databasePath`, `serverIsRunning`, `fail`), seed, reset-password, load-demo, latency-report, scan-secrets, seed-large-menu, `public-env.txt` |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml (chỉ `[test]`), biome.json, tsconfig.base.json, `.env.example`; thư mục chạy: `data/` (SQLite, uploads), `backups/`, `logs/` |
| spikes, docs, test | khác | spike S1..S4; docs/RUNNING-AND-MANUAL-TESTING.md, brief.md; test/setup.ts |

## Script gốc (package.json)
`lint`, `format`, `typecheck` (turbo), `test`, `build` (turbo), `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `db:migrate`, `db:generate` (drizzle-kit generate), `seed`, `reset-password`. Không có `start`. apps/server: `typecheck`, `start`. apps/web: `dev`, `build`, `typecheck`. packages/db: chỉ `typecheck`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, write})`; ghi chạy trong transaction.
- Cấu hình: bảng `CONFIG_VARS` + `loadConfig(env)` thuần; `joinBaseUrl(config)` ở cuối config.ts.
- Script vận hành: hàm thuần xuất ra cho test, khối chạy thật bọc trong `if (import.meta.main)`.
- Đặt tên TypeScript chuẩn; chú thích đầu file giải thích mục đích, kèm mã BR/AC.

## Bảng bếp (cập nhật bởi intent `kitchen-card-icons`)
| Đường dẫn | Nội dung |
|---|---|
| apps/web/src/routes/_staff.k1.tsx | Route `/k1`; `useRealtime(["kitchen"])`, truyền dữ liệu và `role` vào `KitchenBoard` (chưa đọc lại lần này) |
| apps/web/src/components/kitchen/ | `KitchenBoard` (cột, kéo thả), `KitchenItemCard` (thẻ món + nút), `ItemMenu` (W1), `StatusIconBadge`, `DecisionDialog` (5 tệp) |
| apps/web/src/lib/kitchen.ts | Logic thuần: `KITCHEN_COLUMNS`, `NEXT_COLUMN`, `ADVANCE_LABEL`, `BACK_LABEL`, `itemMenuFor`, `canOperateBoard`, `dropAccepted`, `boardItems`, `timeChips`, `itemCommandRequest`, `sendItemCommand`, `vnDayStartMs`; không còn `advanceAll`/`visibleTickets` |
| apps/web/src/realtime/ | `merge.ts` (`regroup`, `ticketColumn`, `mergeItem`, `applyEvent`), `client.ts`, `use-realtime.ts` |
| apps/server/src/api/routes.ts (khối kitchen) | 9 route bếp; `pipeline.ts` `authorize` kiểm `X_ROLES` |
| apps/server/src/realtime/index.ts | SSE: đăng ký kênh, `canSubscribe`, kiểm lại quyền định kỳ |
