# Tóm tắt Code Generation — U2 `u2-staff-shop-floor`

## Trạng thái

**Cả 22 bước của plan đã xong** (checkbox đã tích). `bun run verify` xanh, **exit 0**: Biome (không lỗi) → `tsc --noEmit` cả 6 gói → `bun test` **240 pass, 0 fail** (42 file; trước U2 là 113 pass / 19 file, tức thêm 127 test) → build `apps/web` → `scan-secrets: ok`.

Việc còn lại của người làm:

- Chạy `bun scripts/latency-report.ts logs/demo-<time>.log` trên một lượt demo thật để so với U1 (NFR2.9). Chưa chạy vì cần log của lượt demo thật và yêu cầu cấm chạy demo trên `data/` thật.
- Bấm thử các màn A1, M7, M8 và hộp thoại "Session expired" trên trình duyệt: không có thư viện DOM, test giao diện chỉ kiểm phần trình bày và logic thuần (xem Sai khác).
- `traceability.json` để người làm tự điền (theo yêu cầu).

## Theo từng bước

| Bước | Nội dung | File chính | Test |
|---|---|---|---|
| 1 | Schema và migration | `packages/db/src/schema/{shop-profile,floor-plan}.ts`, `packages/db/drizzle/0001_u2_staff_shop_floor.sql` (+ snapshot, journal) | qua bước 2, 3 |
| 2 | Chuẩn hóa tên bàn, kiểm trùng | `packages/db/src/{table-name-key,ensure-table-keys,pre-migration-check,index}.ts`, `packages/core/src/floor-plan/name-key.ts` | `packages/db/test/table-keys.test.ts` (8) |
| 3 | Nối vào vận hành | `scripts/db-migrate.ts`, `scripts/demo.ts`, `apps/server/src/server.ts` | `scripts/test/db-migrate.test.ts` (4) |
| 4 | Contracts | `packages/contracts/src/{errors,roles,index,events,schemas}.ts`; cập nhật `contract-summary.md` | `packages/contracts/test/contracts.test.ts` (5) |
| 5 | `UPLOADS_DIR` | `apps/server/src/config.ts`, `scripts/public-env.txt`, `.env.example` | `apps/server/test/config.test.ts` (4) |
| 6 | `readLimited`, giới hạn theo route (sửa U1) | `apps/server/src/api/{limited-body,app,pipeline}.ts`, `server.ts` | `body-limit.test.ts` (5) |
| 7 | `RouteDef` mới (sửa U1) | `pipeline.ts`, `idempotency.ts` | `pipeline-routes.test.ts` (5) |
| 8 | StaffAccess quản trị | `packages/core/src/staff-access/{admin,index}.ts`, `core/src/index.ts` | `staff-access-admin.test.ts` (10) |
| 9 | ShopProfile ghi, logo | `packages/core/src/shop-profile/{update,logo,index}.ts` | `shop-profile.test.ts` (12) |
| 10 | FloorPlan ghi, tên chụp (sửa U1) | `packages/core/src/floor-plan/{admin,index}.ts`, `core/src/index.ts`, `table-sessions/index.ts` | `floor-plan-admin.test.ts` (8) |
| 11 | Thu hồi quyền trên SSE (sửa U1) | `apps/server/src/realtime/index.ts`, `bootstrap.ts` | `realtime-revoke.test.ts` (6) |
| 12 | Route quản trị và `/uploads` | `apps/server/src/api/{routes,uploads,app}.ts`, `server.ts`, `test/helpers.ts` | `admin-routes.test.ts` (11), `uploads.test.ts` (4) |
| 13 | Nhật ký `admin.action` | `apps/server/src/api/admin-log.ts`, `pipeline.ts` | `admin-log.test.ts` (2) |
| 14 | `packages/ui` form | `packages/ui/src/field.tsx` | `contrast.test.ts` (3), `field.test.tsx` (5) |
| 15 | Client API, lỗi phiên | `apps/web/src/lib/{api,admin}.ts` | `admin-client.test.ts` (5) |
| 16 | Hộp thoại phiên hết hạn | `components/session-expired-dialog.tsx`, `routes/_staff.tsx` | `session-expired.test.tsx` (4) |
| 17 | Màn A1 | `routes/_staff.a1.tsx`, `components/accounts-view.tsx`, `lib/account-rules.ts` | `a1.test.tsx` (5) |
| 18 | Màn M8, theme | `routes/_staff.m8.tsx`, `components/shop-form-view.tsx`, `lib/shop.tsx`, `routes/{__root,c6}.tsx` | `m8.test.tsx` (5), `theme.test.tsx` (4) |
| 19 | Màn M7, M1 | `routes/_staff.m7.tsx`, `components/tables-admin-view.tsx`; M1 giữ nguyên | `m7.test.tsx` (5) |
| 20 | e2e, không hồi quy, cô lập | | `e2e/admin.test.ts` (2), `verify-isolation.test.ts` (5) |
| 21 | Dữ liệu mẫu, vận hành | `seed.ts` giữ bản ghi quán mẫu; ghi chú dưới đây | |
| 22 | Tóm tắt, kiểm chứng cuối | file này, `source-manifest.json` | `bun run verify` exit 0 |

Sau các bước 6, 7, 10, 11 đã chạy lại test U1 (`idempotency`, `realtime`, `api`, `e2e/skeleton`, thêm `sessions`/`table-sessions` ở bước 10): đều xanh.

## Câu hỏi mở của NFR Design đã chốt

`readLimited` đọc được `request.body` trước khi Elysia phân tích, vì route khai báo `parse: "none"`. Test `body-limit.test.ts` chứng minh body chunked bị cắt và hủy luồng ở giới hạn; `admin-routes.test.ts` tải logo qua đúng đường này.

## Sai khác so với plan

Chi tiết có dấu thời gian nằm ở `memory.md` mục Deviations. Tóm tắt:

- `tableNameKey` đặt ở `@app/db` (db không phụ thuộc core), core gói lại.
- Schema TypeBox của body lỏng hơn giới hạn miền (vd. username 1–80 thô); core kiểm sau khi trim và hạ chữ thường, trả 400 theo từng trường.
- Script `test` gốc thêm `packages/contracts/test` và `packages/ui/test`; tsconfig của `apps/web` và `packages/ui` gồm `test/**/*.tsx`.
- Fixture, `connection.test.ts` và `seed.ts` của U1 thêm `nameKey` (chỉ mục unique mới).
- `Tx.afterCommit` trong `@app/db` để xóa file logo cũ sau khi commit.
- `openSession` lấy chữ cái phiên sau dấu "-" cuối nhãn, để bàn đã đổi tên vẫn cấp đúng chữ tiếp theo.
- Băm mật khẩu làm ở `prepare` của route (thân transaction đồng bộ); thông tin nhật ký đi qua `RouteResult.adminAction`, ghi sau commit.
- `migrateWithBackup` thêm tham số `backupDir`; `purgeOrphanLogos` chỉ chạy khi thư mục uploads đi cùng cơ sở dữ liệu (`uploadsPaired`).
- Realtime: `isStaffSessionValid` bị bỏ; nhịp tim làm đúng một truy vấn nối `staff_session` với `staff_account`.
- Không cài thư viện DOM: test web dùng `renderToStaticMarkup` hoặc duyệt cây phần tử; màn được tách thành view thuần và route mỏng.
- Theme và `GET /shop` là `ShopProvider` phía client (một lần mỗi lần tải trang), không phải loader gốc TanStack; lần vẽ đầu dùng màu mặc định tới khi đọc xong.
- M1 không đổi: mở màn là đọc `GET /tables`, server ẩn bàn lưu trữ. Bàn không có sự kiện realtime nên đổi tên hiện ở lần tải sau.
- `biome check --write` (script `format` của dự án) định dạng lại 38 file, gồm cả file U1; hành vi không đổi.

## Ghi chú vận hành

1. **Sao lưu và khôi phục:** sao chép `data/uploads/` cùng file SQLite. Bản sao lưu trước migration (`VACUUM INTO`) chỉ chứa cơ sở dữ liệu.
2. **Thứ tự cập nhật:** dừng máy chủ → sao lưu cơ sở dữ liệu và `data/uploads/` → `bun run db:migrate` (kiểm tên bàn trùng trước, dừng trước khi đổi gì; rồi sao lưu, migrate, điền khóa tên) → khởi động. Máy chủ từ chối chạy khi còn migration chưa áp hoặc tên bàn trùng.
3. **Quay lui:** quay lui qua migration 0001 là **khôi phục bản sao lưu cơ sở dữ liệu** từ trước migration (không có migration đảo ngược). Thư mục uploads có thể để nguyên: logo mồ côi bị dọn ở lần khởi động tiếp theo.
4. **Cô lập test:** mọi test dùng cơ sở dữ liệu và thư mục uploads tạm; `verify-isolation.test.ts` chứng minh `data/` thật không bị đụng (và hiện chưa tồn tại).
5. **Cấu hình mới:** `UPLOADS_DIR` (mặc định `data/uploads`), đã thêm vào `.env.example` và `scripts/public-env.txt`.

Danh sách đường dẫn đầy đủ: `source-manifest.json`.
