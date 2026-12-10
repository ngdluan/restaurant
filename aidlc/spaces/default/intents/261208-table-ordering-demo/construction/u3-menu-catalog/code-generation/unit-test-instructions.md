# Hướng dẫn test — U3 `u3-menu-catalog`

Nguồn: Testing Posture trong team.md (test-after, `bun test`, không có sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U3; cách dựng test của U1 và U2.

## Thiết lập

- Bộ chạy test là `bun test` (đã dựng ở U1, `bunfig.toml` và `test/setup.ts`). Không cần cài thêm gói cho test.
- Cài thư viện một lần: `bun install`.
- Test dùng cơ sở dữ liệu SQLite tạm trong bộ nhớ hoặc thư mục tạm, và **thư mục uploads tạm**. Test không đọc `.env` thật và không bao giờ đụng `data/app.db` hay `data/uploads/` thật.

## Chạy test của riêng Unit này

Chạy từ gốc workspace. Mỗi lệnh giới hạn theo đường dẫn test của U3:

| Phạm vi | Lệnh |
|---|---|
| Contract và hàm `discountPct` | `bun test packages/contracts/test/discount.test.ts packages/contracts/test/contracts.test.ts` |
| Lớp dữ liệu, khóa tên, migration, `writeTx` | `bun test packages/db/test/name-keys.test.ts packages/db/test/migration-0002.test.ts packages/db/test/write-tx-sink.test.ts scripts/test/db-migrate.test.ts` |
| Mô-đun uploads | `bun test packages/core/test/uploads.test.ts` |
| MenuCatalog (đọc, nhóm, nguyên liệu, món, ảnh, availability) | `bun test packages/core/test/menu-catalog.test.ts packages/core/test/menu-queries.test.ts packages/core/test/admin-categories.test.ts packages/core/test/admin-ingredients.test.ts packages/core/test/admin-dishes.test.ts packages/core/test/dish-image.test.ts packages/core/test/availability.test.ts` |
| ApiLayer, `/uploads`, route | `bun test apps/server/test/body-limit.test.ts apps/server/test/uploads.test.ts apps/server/test/menu-routes.test.ts apps/server/test/menu-sse.test.ts apps/server/test/menu-admin-log.test.ts` |
| Giao diện | `bun test apps/web/test/m4.test.tsx apps/web/test/m5.test.tsx apps/web/test/m6.test.tsx apps/web/test/dish-card.test.tsx apps/web/test/c1-realtime.test.tsx apps/web/test/no-raw-html.test.ts` |
| Script | `bun test scripts/test/latency-report.test.ts scripts/test/seed-large-menu.test.ts` |
| e2e và hiệu năng | `bun test apps/server/test/e2e/menu.test.ts apps/server/test/menu-perf.test.ts` |

Lệnh chạy được ngay ở bước đầu tiên có test: `bun test packages/contracts/test/discount.test.ts`.

Cổng trước commit (cả U1, U2 và U3): `bun run verify`.

Các bước sửa mã U1 hoặc U2 (Step 2, 4, 5, 8) phải chạy thêm test của U1 và U2 liên quan ngay sau bước: `bun test apps/server/test/idempotency.test.ts apps/server/test/realtime.test.ts apps/server/test/api.test.ts apps/server/test/e2e/skeleton.test.ts apps/server/test/e2e/admin.test.ts apps/server/test/admin-routes.test.ts packages/core/test/shop-profile.test.ts packages/core/test/floor-plan-admin.test.ts packages/db/test/table-keys.test.ts`.

## Khối lượng test (Standard)

5–8 test mỗi khối, cộng test integration ở ranh giới chính; tổng khoảng 90 test:

| Khối | Số test dự kiến |
|---|---|
| `discountPct` (bảng 14 giá trị) và contract | 10 |
| Khóa tên, migration 0002, `writeTx` bắt lỗi sink | 12 |
| Mô-đun uploads | 7 |
| `GET /menu` (đọc, đếm ba câu lệnh) | 6 |
| Nhóm và nguyên liệu | 12 |
| Món, ảnh món, availability | 16 |
| Giới hạn thân, `/uploads`, route U3, SSE, nhật ký | 16 |
| Giao diện (M4, M5, M6, thẻ món, sự kiện, quét HTML thô) | 14 |
| Script (`latency-report`, `seed-large-menu`) | 4 |
| e2e và hiệu năng | 4 |

## Mức phủ

Không đặt sàn phủ (team.md). Ưu tiên test cho quy tắc nghiệp vụ và NFR có rủi ro: quyền từng cờ Hidden và Sold out, tên không trùng, xóa hay lưu trữ món, tính `discountPct`, kiểm tra file ảnh và giới hạn thân, migration có dữ liệu cũ, không có N+1 ở `GET /menu`.

## Mock và stub

- Không mock cơ sở dữ liệu: dùng SQLite thật trong bộ nhớ qua helper của `test/setup.ts` và `apps/server/test/helpers.ts`.
- Đếm câu lệnh: bọc `sqlite.prepare` (Drizzle bun-sqlite chạy mọi truy vấn qua `client.prepare`; bọc `query` sẽ đếm 0).
- Sink ném lỗi: một hàm `setEventSink` thử ném, để kiểm `writeTx` không biến thao tác đã commit thành lỗi.
- File ảnh: dựng byte mẫu nhỏ cho từng định dạng bằng hàm trong test và một tệp 5 MB tổng hợp cho các test giới hạn; không dùng ảnh thật.
- SSE: dùng `Scheduler` có thể tiêm của U1 như ở U2, không chờ 15 giây.

## Dữ liệu test

Chỉ dữ liệu thử (project.md): quán "Test Restaurant", món và nguyên liệu giả ("Pho Bo", "Beef"). Không dùng dữ liệu khách hàng thật.
