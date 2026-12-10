# Hướng dẫn test — U8 `u8-ai-assistant`

Nguồn: team.md (test-after, `bun test`, không sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U8.

## Thiết lập

`bun test` đã dựng từ U1; `bun install`. SQLite tạm, dữ liệu thử. **Không test nào gọi dịch vụ thật hay đọc khóa thật**: mọi test dùng `FakeProvider` hoặc `fetch` giả.

## Chạy test của riêng Unit này

| Phạm vi | Lệnh |
|---|---|
| Contract và cấu hình | `bun test packages/contracts/test/u8-contracts.test.ts apps/server/test/u8-config.test.ts` |
| Lõi | `bun test packages/core/test/ai-assistant.test.ts packages/core/test/ai-chain.test.ts packages/core/test/ai-limits.test.ts packages/core/test/ai-attacks.test.ts` |
| Adapter | `bun test apps/server/test/ai-adapters.test.ts` |
| Route | `bun test apps/server/test/ai-routes.test.ts apps/server/test/ai-failure-isolation.test.ts` |
| Giao diện | `bun test apps/web/test/u8-ui.test.tsx apps/web/test/u8-fill.test.tsx apps/web/test/no-raw-html.test.ts` |

Lệnh chạy được ngay: `bun test packages/contracts/test/u8-contracts.test.ts`.

Cổng trước commit: `bun run verify`. Bước sửa mã dùng chung (`api.ts`, `server.ts`) chạy thêm: `bun test packages/core/test apps/server/test/idempotency.test.ts apps/server/test/e2e/skeleton.test.ts`.

## Khối lượng test (Standard)

| Khối | Số test dự kiến |
|---|---|
| Contract, cấu hình | 6 |
| Lõi (chuỗi, giới hạn, lời nhắc, kiểm đầu ra, tấn công) | 28 |
| Adapter | 8 |
| Route, cô lập lỗi | 10 |
| Giao diện | 10 |

## Mức phủ

Không đặt sàn (team.md). Ưu tiên: lỗi AI không ảnh hưởng đặt món, hạn mức 20 câu/10 phút, 15s/30s, khóa không lọt vào log hay trình duyệt, đầu ra chỉ gợi ý món có thật, bộ câu tấn công.

## Kiểm tay với khóa thật (ngoài `bun test`, trước demo)

Chạy spike S2/S3 với khóa thật, ghi vào `spikes/RESULTS.md`; thử một câu hỏi thật và một lần ép lỗi nhà cung cấp chính để thấy dự phòng.
