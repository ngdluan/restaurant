# Hướng dẫn test — U4 `u4-sessions-cart`

Nguồn: Testing Posture trong team.md (test-after, `bun test`, không có sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U4; cách dựng test của U1–U3.

## Thiết lập

- Bộ chạy test là `bun test` (đã dựng ở U1, `bunfig.toml` và `test/setup.ts`). Cài thư viện một lần: `bun install`.
- Test dùng SQLite tạm và thư mục uploads tạm; không đọc `.env` thật và không đụng `data/app.db` hay `data/uploads/` thật. Chỉ dùng dữ liệu thử.

## Chạy test của riêng Unit này

Chạy từ gốc workspace; mỗi lệnh giới hạn theo đường dẫn test của U4:

| Phạm vi | Lệnh |
|---|---|
| Contract | `bun test packages/contracts/test/u4-contracts.test.ts` |
| Migration | `bun test packages/db/test/migration-0003.test.ts` |
| Lõi (giỏ, gửi đơn, hủy, join) | `bun test packages/core/test/shared-cart-u4.test.ts packages/core/test/ordering-u4.test.ts packages/core/test/cancel-requests.test.ts packages/core/test/join-u4.test.ts` |
| ApiLayer và route | `bun test apps/server/test/rate-limit.test.ts apps/server/test/cart-routes.test.ts apps/server/test/cancel-routes.test.ts apps/server/test/join-race.test.ts apps/server/test/u4-sse.test.ts apps/server/test/u4-after-checkout.test.ts` |
| Giao diện | `bun test apps/web/test/merge.test.ts apps/web/test/c3.test.tsx apps/web/test/c4.test.tsx apps/web/test/c7.test.tsx apps/web/test/c6.test.tsx apps/web/test/c1w.test.tsx apps/web/test/m1-badge.test.tsx apps/web/test/no-raw-html.test.ts` |
| Hiệu năng | `bun test apps/server/test/u4-perf.test.ts` |

Lệnh chạy được ngay ở bước đầu tiên có test: `bun test packages/contracts/test/u4-contracts.test.ts`.

Cổng trước commit (U1–U4): `bun run verify`. Các bước sửa mã U1–U3 chạy thêm test liên quan của chúng: `bun test apps/server/test/idempotency.test.ts apps/server/test/realtime.test.ts apps/server/test/api.test.ts apps/server/test/e2e/skeleton.test.ts packages/core/test`.

## Khối lượng test (Standard)

| Khối | Số test dự kiến |
|---|---|
| Contract và migration | 8 |
| Giỏ và gửi đơn | 14 |
| Yêu cầu hủy | 14 |
| Join và replay | 8 |
| Trần tốc độ | 5 |
| Route, SSE, sau checkout | 12 |
| Giao diện | 12 |
| Hiệu năng | 3 |

## Mức phủ

Không đặt sàn (team.md). Ưu tiên: sau checkout 100% ghi bị từ chối, SSE nối lại không mất không nhân đôi, gửi trùng một đơn, đồng thời hủy một thắng, tranh chấp mã một thắng. Mức phủ của toàn dự án (nếu có) do Build and Test kiểm trên toàn bộ suite.

## Mock và stub

- Không mock cơ sở dữ liệu: SQLite thật trong bộ nhớ qua helper của `test/setup.ts`.
- Đồng hồ: dùng `clock` và `Scheduler` tiêm được của U1 cho trần tốc độ, hạn mã và cửa sổ 60 giây; không chờ thật.
- SSE: kết nối thử qua hub như `realtime.test.ts` của U1.
