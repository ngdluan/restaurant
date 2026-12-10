<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T23:50:00Z — Kết quả spike ghi ở `spikes/RESULTS.md` theo plan đã duyệt (Step 1); `bolt-plan.md` nhắc `<record>/construction/spikes.md`, nhưng plan là nguồn được duyệt sau cùng nên theo plan.
- 2026-12-08T23:50:00Z — API thư viện đã kiểm trên mã nguồn và kiểu của gói đã cài (Context7 lỗi khóa API): `@tanstack/react-start@1.170.1` (vite plugin `tanstackStart()` từ `@tanstack/react-start/plugin/vite`, `getRouter()` trong `src/router.tsx`, build ra `dist/client` + `dist/server/server.js` export mặc định `{ fetch(request) }`; theo `skills/react-start/SKILL.md` đi kèm gói); `elysia@1.4.32` (`app.fetch`, `app.handle(Request)`, `.all('*')`, `mount()` trong `dist/index.d.ts`); `Bun.serve({ idleTimeout, hostname, fetch })` chạy được trên bun 1.4.4; `@google/adk@2.5.0` (`LlmAgent`, `Gemini({ apiKey })`, `InMemoryRunner.runEphemeral`, `BaseLlm.generateContentAsync`, `RoutedLlm({ models, router(models, req, errorContext) })` trong `dist/types`).
- 2026-12-08T23:50:00Z — Tên biến khóa AI lấy từ hồ sơ: `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`.

- 2026-12-09T02:30:00Z — API đã kiểm trên mã nguồn/kiểu của gói đã cài (Context7 lỗi khóa): Elysia 1.4.32 (`app.route(method, path, handler, { parse: "none" })`, `app.all("*")`, `params` là undefined khi route không có tham số); `bun:sqlite` (`db.transaction().immediate()`, savepoint lồng, `VACUUM INTO`); Drizzle (bun-sqlite, `migrate` từ thư mục migration); `Bun.serve` (`idleTimeout`, `maxRequestBodySize`, `port: 0`); TanStack Start 1.17x (`tanstackStart()` plugin, `createFileRoute`, `createRootRoute` với `head()`, import CSS bằng `?url`, `routeTree.gen.ts` do plugin sinh); Vite 8 + `@tailwindcss/vite`.
- 2026-12-09T02:30:00Z — Đã kiểm thật: bản build web chạy SSR qua `startServer` trên cùng cổng với API và `/assets` (test `apps/server/test/e2e/web.test.ts`).

## Deviations
- 2026-12-09T02:30:00Z — Dùng `/auth/me` thay `/me`; không có CLI shadcn/radix nên component viết tay kiểu shadcn và dùng `<dialog>` gốc; `noUndeclaredEnvVars` tắt trong Biome. Chi tiết trong `code-summary.md`.
- 2026-12-09T02:30:00Z — Step 1: S4 hoãn theo quyết định của người làm; S2/S3 chưa chạy. Step 1 đã tick với ghi chú đó.
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T00:05:00Z — Dừng sau phần việc của Step 1 (S1 đạt, S2/S3/S4 chưa chạy); Step 1 chưa tick, Step 2–32 chưa làm. `@google/adk` cài với `--omit=peer` để tránh kéo peer tùy chọn nặng.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

- 2026-12-09T02:30:00Z — Idempotency: 2xx được lưu, 4xx `DomainError` rollback về savepoint rồi lưu 4xx, 5xx rollback hết và không lưu; mã QR thô không bao giờ được lưu trong bản ghi idempotency (dựng lại khi phát lại). Đánh đổi: phức tạp hơn, đổi lại gửi lại không tạo đơn thứ hai và không rò mã.
- 2026-12-09T02:30:00Z — Màn hình React không có test trình duyệt (không có công cụ trong plan); độ tin cậy dựa vào type-check, build, SSR test và kiểm tay cùng S4.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T00:05:00Z — S4 chưa chạy: tunnel có sẵn trong `~/.cloudflared/` trỏ tới dự án khác (cổng 8788), `cloudflared` bị allowlist shell chặn với trợ lý, và cần điện thoại thật. Người làm chọn hostname/ingress, chạy tunnel và thử trên iPhone + Android ≥ 10 phút (xem `spikes/RESULTS.md`). Build dừng trước Step 2 theo plan.
- 2026-12-09T00:05:00Z — S2/S3 chưa chạy vì repo chưa có `.env` với `GOOGLE_AI_STUDIO_API_KEY`, `DEEPSEEK_API_KEY`; không chặn U1.
- 2026-12-09T02:30:00Z — Người làm cần chạy S4 (tunnel + hai điện thoại, ≥ 10 phút) và `bun scripts/load-demo.ts --minutes 10 --base-url <PUBLIC_BASE_URL>` trước khi xác nhận lát cắt ở Bolt 4; NFR8.1, NFR8.2 ghi `Deferred` trong `traceability.json`. Chưa kiểm tay các màn trên điện thoại thật.
