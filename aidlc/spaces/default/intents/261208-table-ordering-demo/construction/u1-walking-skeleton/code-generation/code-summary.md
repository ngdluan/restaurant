# Tóm tắt Code Generation — U1 `u1-walking-skeleton`

## Trạng thái

**Cả 32 bước của plan đã xong.** `bun run verify` xanh (exit 0): Biome (133 file, không lỗi) → `tsc --noEmit` mọi gói (turbo) → `bun test` **113 pass, 0 fail** (19 file) → `turbo build` (apps/web) → `scan-secrets` ok.

Việc còn lại của người làm: **chạy S4** (SSE qua Cloudflare named tunnel trên hai điện thoại, ≥ 10 phút) và chạy `bun scripts/load-demo.ts --minutes 10 --base-url <PUBLIC_BASE_URL>`; cả hai phải đạt trước khi người làm xác nhận lát cắt ở Bolt 4. Chưa ai chạy `cloudflared`, và chưa kiểm tay trên điện thoại.

| Spike | Kết quả | Ghi chú |
|---|---|---|
| S1 — TanStack Start trên Bun, Elysia phục vụ cùng cổng | **Đạt** | Được dùng thật: `apps/server` phục vụ SSR, `/assets`, API và SSE trên một cổng (test `apps/server/test/e2e/web.test.ts`) |
| S2 — Google ADK trên Bun | **Chưa chạy** | Không thuộc U1 |
| S3 — ADK gọi DeepSeek / Google AI Studio | **Chưa chạy** | Không thuộc U1 |
| S4 — SSE qua Cloudflare named tunnel trên điện thoại | **Hoãn (người làm quyết định)** | Phải đạt trước khi xác nhận lát cắt ở Bolt 4; xem `spikes/RESULTS.md` |

## Cách chạy

- Lần đầu: `cp .env.example .env`, điền `SEED_STAFF_PASSWORD` (và `ALLOWED_ORIGINS`, `PUBLIC_BASE_URL`, `TUNNEL_NAME` nếu dùng tunnel), `bun install`, `bun run seed`.
- Demo: `bun run demo` (kiểm `.env`, migrate có sao lưu khi có migration mới, build web nếu thiếu, `cloudflared` nếu có `TUNNEL_NAME`, máy chủ, `/health` mỗi 30 giây, log vào `logs/`).
- Cổng trước commit: `bun run verify`. Báo cáo độ trễ: `bun scripts/latency-report.ts logs/demo-<time>.log`.

## Đã xây dựng

- `packages/contracts`, `packages/db` (Drizzle + bun:sqlite, migration), `packages/core` (StaffAccess, FloorPlan, MenuCatalog, TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, ShopProfile, DemoSetup), `packages/ui` (theme, `formatMoney`, `formatCountdown`, component kiểu shadcn).
- `apps/server`: ApiLayer 7 bước (giới hạn body 64 KB, header bảo mật, kiểm Origin, xác thực cookie, x-roles, TypeBox, idempotency), Realtime SSE (`seq` theo kênh, `epoch`, `ping` 15 giây, snapshot trong một transaction), `web.ts` phục vụ bản build web.
- `apps/web`: TanStack Start, màn S1, W1, A1, M1, M2, M3 (bước 1), trang vào phiên `/join/$code`, C1, C2, C3, C4, C6, K1; client realtime (`merge.ts`, `client.ts`, `use-realtime.ts`).
- `scripts/`: `demo`, `db-migrate`, `seed`, `reset-password`, `scan-secrets`, `latency-report`, `load-demo`, `public-env.txt`.

Danh sách đường dẫn đầy đủ: `source-manifest.json`.

## Test

113 test pass: `packages/core/test` (smoke, staff-access, table-sessions, menu-catalog, shared-cart, ordering, kitchen-workflow), `packages/db/test`, `apps/server/test` (api, idempotency, sessions, realtime, kitchen-cancel, checkout, e2e/skeleton 3 lượt, e2e/web), `apps/web/test` (realtime-merge), `scripts/test` (scan-secrets 5, latency-report 2). Không đặt mức phủ tối thiểu (team.md).

Không có test giao diện trình duyệt: màn React chỉ được kiểm bằng type-check, build và việc máy chủ trả SSR (`web.test.ts` kiểm trang đăng nhập). Việc bấm thử các màn trên trình duyệt/điện thoại là kiểm tay của người làm cùng S4.

## Sai khác so với plan

- Route dùng đường dẫn của contract dưới `/api`: `/auth/me` (không phải `/me`), `/realtime/snapshot`, `/realtime/stream`; `/health` còn có alias ở gốc.
- Không có CLI shadcn hay radix: component viết tay theo kiểu shadcn (cva, clsx, tailwind-merge) và dùng thẻ `<dialog>` gốc, để không phải cài thêm gói ngoài plan.
- `EventSource` không thấy mã HTTP, nên client gọi snapshot để dò 401/403/409 sau khi luồng lỗi.
- Thứ tự món trong một phiếu dựa vào ULID đơn điệu (`ulid()` đã sửa để cùng mili-giây vẫn tăng).
- Bun trả 413 trần khi body vượt 64 KB + 1 KB (trước khi vào ApiLayer); trong khoảng đó ApiLayer trả phong bì lỗi chuẩn.
- `biome.json`: tắt `noUndeclaredEnvVars` (đọc biến môi trường là có chủ ý).
- `scripts/load-demo.ts` chạy kịch bản bằng dữ liệu seed, không nạp dữ liệu phóng to riêng.

## Phần bổ sung contract

`SESSION_SWITCH_REQUIRED`, `leaveCurrent`, `currentSessionLabel`, `GET /health`, sự kiện `ping`, 409 `SESSION_CLOSED` cho route SSE, `GET /admin/accounts` (cho A1).
