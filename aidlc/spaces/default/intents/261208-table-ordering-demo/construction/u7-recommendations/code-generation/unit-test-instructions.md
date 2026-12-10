# Hướng dẫn test — U7 `u7-recommendations`

Nguồn: team.md (test-after, `bun test`, không sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U7.

## Thiết lập

`bun test` đã dựng từ U1; `bun install`. SQLite tạm, dữ liệu thử, không đọc `.env` thật.

## Chạy test của riêng Unit này

| Phạm vi | Lệnh |
|---|---|
| Contract và cấu hình | `bun test packages/contracts/test/u7-contracts.test.ts apps/server/test/u7-config.test.ts` |
| Lõi | `bun test packages/core/test/recommendations.test.ts packages/core/test/ordering-stats.test.ts` |
| Route | `bun test apps/server/test/recommendations-routes.test.ts` |
| Giao diện | `bun test apps/web/test/u7-ui.test.tsx apps/web/test/no-raw-html.test.ts` |
| Hiệu năng | `bun test apps/server/test/u7-perf.test.ts` |

Lệnh chạy được ngay: `bun test packages/contracts/test/u7-contracts.test.ts`.

Cổng trước commit: `bun run verify`. Bước sửa mã U1–U5 chạy thêm: `bun test packages/core/test apps/server/test/idempotency.test.ts apps/server/test/e2e/skeleton.test.ts`.

## Khối lượng test (Standard)

| Khối | Số test dự kiến |
|---|---|
| Contract, cấu hình | 5 |
| Lõi | 14 |
| Route | 8 |
| Giao diện | 6 |
| Hiệu năng | 2 |

## Mức phủ

Không đặt sàn (team.md). Ưu tiên: ngưỡng `MIN_SUPPORT`, loại Cancelled và Sold out, phiên đóng và công tắc tắt trả rỗng, lỗi gợi ý không chặn đặt món.

## Mock và stub

SQLite thật trong bộ nhớ; `Clock` tiêm được cho cửa sổ 30 ngày và bộ đệm 60 giây; không gọi dịch vụ ngoài.
