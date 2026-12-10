# Hướng dẫn test — U5 `u5-kitchen-waiter`

Nguồn: Testing Posture trong team.md (test-after, `bun test`, không sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U5.

## Thiết lập

`bun test` đã dựng từ U1. Cài thư viện: `bun install`. Test dùng SQLite tạm, không đụng `data/app.db`, không đọc `.env` thật, chỉ dữ liệu thử.

## Chạy test của riêng Unit này

Chạy từ gốc workspace:

| Phạm vi | Lệnh |
|---|---|
| Contract | `bun test packages/contracts/test/u5-contracts.test.ts` |
| Lõi | `bun test packages/core/test/kitchen-decide.test.ts packages/core/test/kitchen-revert-remake.test.ts packages/core/test/kitchen-board-takeaway.test.ts` |
| Route, trần tốc độ, SSE | `bun test apps/server/test/kitchen-routes.test.ts apps/server/test/kitchen-rate-limit.test.ts apps/server/test/kitchen-sse.test.ts` |
| Giao diện | `bun test apps/web/test/u5-merge.test.ts apps/web/test/k1.test.tsx apps/web/test/w1.test.tsx apps/web/test/ordering-for.test.tsx apps/web/test/no-raw-html.test.ts` |
| Hiệu năng | `bun test apps/server/test/u5-perf.test.ts` |

Lệnh chạy được ngay: `bun test packages/contracts/test/u5-contracts.test.ts`.

Cổng trước commit: `bun run verify`. Bước sửa mã U1–U4 chạy thêm: `bun test packages/core/test apps/server/test/idempotency.test.ts apps/server/test/realtime.test.ts apps/server/test/e2e/skeleton.test.ts`.

## Khối lượng test (Standard)

| Khối | Số test dự kiến |
|---|---|
| Contract | 4 |
| Lõi (decide, revert, remake, board) | 22 |
| Route, tốc độ, SSE | 16 |
| Giao diện | 14 |
| Hiệu năng | 3 |

## Mức phủ

Không đặt sàn (team.md). Ưu tiên: Approve/Reject đúng quyền, tranh chấp Approve với rút, lùi trạng thái đóng yêu cầu `expired`, K1 chỉ đọc cho Manager/SuperAdmin, "All →" không bị `RATE_LIMITED` giả.

## Mock và stub

SQLite thật trong bộ nhớ; đồng hồ và `Scheduler` tiêm được; SSE qua hub như `realtime.test.ts`; kéo thả kiểm bằng nút thay thế và hàm xử lý, không mô phỏng trình duyệt thật.
