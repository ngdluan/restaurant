# Hướng dẫn test — U6 `u6-checkout-complete`

Nguồn: team.md (test-after, `bun test`, không sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U6.

## Thiết lập

`bun test` đã dựng từ U1; `bun install`. SQLite tạm, dữ liệu thử, không đọc `.env` thật.

## Chạy test của riêng Unit này

| Phạm vi | Lệnh |
|---|---|
| Contract | `bun test packages/contracts/test/u6-contracts.test.ts` |
| Lõi | `bun test packages/core/test/checkout-decisions-kitchen.test.ts packages/core/test/checkout-decisions.test.ts packages/core/test/checkout-rollback.test.ts` |
| Route, ma trận, đua | `bun test apps/server/test/checkout-routes.test.ts apps/server/test/after-checkout-matrix.test.ts apps/server/test/checkout-race.test.ts` |
| E2E ca làm việc | `bun test apps/server/test/e2e/shift.test.ts` |
| Giao diện | `bun test apps/web/test/m3.test.tsx apps/web/test/no-raw-html.test.ts` |

Lệnh chạy được ngay: `bun test packages/contracts/test/u6-contracts.test.ts`.

Cổng trước commit: `bun run verify`. Vì sửa lõi dùng chung (checkout, kitchen-workflow), chạy thêm: `bun test packages/core/test apps/server/test/idempotency.test.ts apps/server/test/e2e/skeleton.test.ts`.

## Khối lượng test (Standard)

| Khối | Số test dự kiến |
|---|---|
| Contract | 5 |
| Lõi (quyết định, rollback bằng điểm chèn lỗi) | 18 |
| Route, ma trận sau checkout, chạy đua | 14 |
| E2E | 3 |
| Giao diện | 10 |

## Mức phủ

Không đặt sàn (team.md). Ưu tiên tiêu chí thành công của nhóm: sau checkout mọi lần đặt món của phiên bị từ chối 100%; không lọt đơn khi đua; checkout lỗi giữa chừng không để lại trạng thái dở.

## Mock và stub

SQLite thật trong bộ nhớ; `Clock` tiêm được; lỗi tiêm bằng `hooks.afterStep`; không dịch vụ ngoài.
