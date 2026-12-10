# Hướng dẫn test — U2 `u2-staff-shop-floor`

Nguồn: Testing Posture trong team.md (test-after, `bun test`, không có sàn phủ, cổng `bun run verify`); `code-generation-plan.md` của U2; cách dựng test của U1.

## Thiết lập

- Bộ chạy test là `bun test` (đã dựng ở U1, `bunfig.toml` và `test/setup.ts`). Không cần cài thêm gói cho test.
- Cài thư viện một lần: `bun install`.
- Test dùng cơ sở dữ liệu SQLite tạm trong bộ nhớ hoặc thư mục tạm, và **thư mục uploads tạm**. Test không đọc `.env` thật và không bao giờ đụng `data/app.db` hay `data/uploads/` thật.

## Chạy test của riêng Unit này

Chạy từ gốc workspace. Mỗi lệnh giới hạn theo đường dẫn test của U2:

| Phạm vi | Lệnh |
|---|---|
| Lớp dữ liệu và migration | `bun test packages/db/test/table-keys.test.ts scripts/test/db-migrate.test.ts` |
| Contract | `bun test packages/contracts/test/contracts.test.ts` |
| Khối nghiệp vụ | `bun test packages/core/test/staff-access-admin.test.ts packages/core/test/shop-profile.test.ts packages/core/test/floor-plan-admin.test.ts` |
| ApiLayer và route | `bun test apps/server/test/config.test.ts apps/server/test/body-limit.test.ts apps/server/test/pipeline-routes.test.ts apps/server/test/admin-routes.test.ts apps/server/test/uploads.test.ts apps/server/test/admin-log.test.ts` |
| Realtime | `bun test apps/server/test/realtime-revoke.test.ts` |
| Giao diện | `bun test packages/ui/test/contrast.test.ts packages/ui/test/field.test.tsx apps/web/test/session-expired.test.tsx apps/web/test/a1.test.tsx apps/web/test/m8.test.tsx apps/web/test/theme.test.tsx apps/web/test/m7.test.tsx` |
| e2e và cách ly | `bun test apps/server/test/e2e/admin.test.ts apps/server/test/verify-isolation.test.ts` |

Lệnh chạy được ngay ở bước đầu tiên có test: `bun test packages/db/test/table-keys.test.ts`.

Cổng trước commit (cả U1 và U2): `bun run verify`.

Các bước sửa mã U1 (Step 6, 7, 10, 11) phải chạy thêm test U1 liên quan ngay sau bước: `bun test apps/server/test/idempotency.test.ts apps/server/test/realtime.test.ts apps/server/test/api.test.ts apps/server/test/e2e/skeleton.test.ts`.

## Khối lượng test (Standard)

5–8 test mỗi khối, cộng test integration ở ranh giới chính; tổng khoảng 70 test:

| Khối | Số test dự kiến |
|---|---|
| StaffAccess quản trị | 8 (cộng ma trận quyền từ một bảng dữ liệu) |
| ShopProfile và logo | 8 |
| FloorPlan quản trị | 7 |
| Giới hạn thân, `RouteDef`, route quản trị, `/uploads` | 18 |
| Realtime thu hồi | 5 |
| Nhật ký quản trị | 4 |
| Migration và `ensureTableKeys` | 6 |
| Contract, cấu hình | 5 |
| Giao diện (`ui`, A1, M7, M8, hộp thoại, theme) | 14 |
| e2e và cách ly | 3 |

## Mức phủ

Không đặt sàn phủ (team.md). Ưu tiên test cho quy tắc nghiệp vụ và NFR có rủi ro: phạm vi quyền của Manager, thu hồi phiên, kiểm tra file logo, đường dẫn `/uploads`, giới hạn thân, migration tên bàn.

## Mock và stub

- Không mock cơ sở dữ liệu: dùng SQLite thật trong bộ nhớ qua helper của `test/setup.ts` và `apps/server/test/helpers.ts`.
- Đồng hồ: dùng `clock.ts` của U1 để kiểm hết hạn phiên.
- File logo: dựng byte mẫu nhỏ cho từng định dạng bằng hàm trong test; không dùng ảnh thật của khách.
- SSE: dùng `Scheduler` có thể tiêm (`intervalScheduler` của U1) để kích heartbeat trong test, không chờ 15 giây.

## Dữ liệu test

Chỉ dữ liệu thử (project.md): tên đăng nhập và mật khẩu giả, quán "Test Restaurant". Mật khẩu thử trong test được đánh dấu để test nhật ký quét tìm. Không dùng dữ liệu khách hàng thật.
