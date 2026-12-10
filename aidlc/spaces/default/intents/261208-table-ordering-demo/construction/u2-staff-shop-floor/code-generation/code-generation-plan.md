# Kế hoạch Code Generation — U2 `u2-staff-shop-floor`

## Summary

- Builds: quản trị nhân sự (A1), thông tin quán và logo (M8), thiết lập bàn (M7), hộp thoại "Session expired", dòng liên hệ ở C6, cùng các thay đổi lên U1 mà chúng cần (giới hạn thân theo route, đường `write` không khóa Idempotency, kiểm vai trò ở heartbeat SSE, tên bàn chụp ở `staffState`)
- Adds: cột `shop_settings.logo_mime`, cột `shop_settings.logo_version`, cột `dining_table.name_key`, chỉ mục duy nhất `dining_table_active_name_key` (thay `dining_table_active_name`); thư mục `data/uploads/`; biến môi trường `UPLOADS_DIR`; một migration Drizzle; các route `PUT` và `DELETE /admin/shop/logo`, `GET /admin/tables`, `GET /uploads/{file}`; mã lỗi `TABLE_NAME_TAKEN`; bảng `BODY_LIMITS` và `UPLOAD_PREFIXES` trong `@app/contracts`; sự kiện `AccountAccessChanged`
- Touches: `packages/{contracts,db,core,ui}/`, `apps/server/`, `apps/web/`, `scripts/{db-migrate,demo,public-env.txt}`, `.env.example`, `test/setup.ts`
- Tests: khoảng 70 test `bun test`: unit theo từng khối, integration qua HTTP cho route quản trị, giới hạn thân, `/uploads`, thu hồi SSE và migration; mở rộng e2e lát cắt của U1

## Đầu vào

- `functional-spec.md`, `rules.md` (BR11.1–BR14.1), `entities.md` của Functional Design U2;
- sáu tệp NFR Requirements và sáu tệp NFR Design của U2 (`security-design.md`, `reliability-design.md`, `performance-design.md`, `scalability-design.md`, `observability-design.md`, `logical-components.md`);
- `infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md` của Infrastructure Design U2;
- `contract-summary.md`, `components.md`, `unit-of-work.md`, `requirements.md`;
- mã của U1 mà U2 sửa: `apps/server/src/{server,config,main}.ts`, `apps/server/src/api/{app,pipeline,routes,services,idempotency}.ts`, `apps/server/src/realtime/index.ts`, `packages/{contracts,db,core,ui}`, `apps/web/src/routes/_staff.*.tsx`, `scripts/{db-migrate,demo}.ts`.

## Phương pháp kiểm thử

- **Testing Contract:** test-after (team.md). Với mỗi lớp có thể kiểm thử, viết phần cài đặt trước, rồi viết và chạy test của lớp đó trước khi sang lớp tiếp theo. Bộ chạy test `bun test` đã có từ U1, nên không cần bước dựng lại; lệnh theo từng đường dẫn nằm ở `unit-test-instructions.md`.
- **Test Strategy:** Standard, tức 5–8 test cho mỗi khối, cộng test integration ở các ranh giới chính.
- **Mức phủ:** không đặt sàn (team.md, Q5 của Practices Discovery).
- **Cổng kiểm tra:** `bun run verify` xanh trước mỗi commit vào `claude`. Các bước đánh dấu "sửa mã U1" phải giữ `bun run verify` và e2e lát cắt của U1 xanh ngay sau bước đó, trước khi sang bước kế.
- **Test không đụng dữ liệu thật:** mọi test tạo cơ sở dữ liệu tạm và thư mục uploads tạm, rồi truyền cả hai (`infrastructure-specification.md`, mục ghép đôi uploads với cơ sở dữ liệu). Chỉ dùng dữ liệu thử.

## Nền: schema, migration, contract, cấu hình

- [x] **Step 1 — Schema Drizzle và migration.**
  - `packages/db/src/schema/shop-profile.ts`: thêm `logoMime` (text, null) và `logoVersion` (integer, not null, mặc định 0) cho `ShopSettings` (`entities.md`, FR10.1, BR12.3).
  - `packages/db/src/schema/floor-plan.ts`: thêm `nameKey` (text, not null, mặc định `''`) cho `DiningTable`; bỏ chỉ mục duy nhất `dining_table_active_name`; thêm chỉ mục duy nhất `dining_table_active_name_key` trên `nameKey` với điều kiện `archived = 0` (BR13.1).
  - Sinh migration bằng drizzle-kit; bổ sung tay vào migration câu `UPDATE dining_table SET name_key = lower(trim(name))` cho các hàng đã có (NFR14.7).
  - Không sửa migration đầu của U1.

  Truy vết: BR12.3, BR13.1, NFR14.7.
- [x] **Step 2 — Hàm chuẩn hóa tên bàn và kiểm trùng migration.**
  - `packages/core/src/floor-plan/name-key.ts`: `normalizeTableName(name): { name, nameKey }` (cắt khoảng trắng, NFC, chữ thường theo `toLocaleLowerCase("vi")`).
  - `packages/db/src/ensure-table-keys.ts`: `ensureTableKeys(db)`: idempotent, tính lại khóa đầy đủ cho bàn chưa lưu trữ; trùng thì không sửa gì và trả danh sách tên trùng; ngược lại cập nhật hai pha (khóa tạm `\u0000<id>`, rồi khóa cuối) trong một giao dịch (`reliability-design.md` mục 5).
  - `packages/db/src/pre-migration-check.ts`: `findDuplicateTableNames(rawDb)` chạy truy vấn gộp theo `lower(trim(name))`; bỏ qua nếu bảng `dining_table` chưa tồn tại (kiểm `sqlite_master`).
  - Test: `packages/db/test/table-keys.test.ts` (trùng, hai pha không va chạm, chạy lại là không-op, cơ sở dữ liệu mới).

  Truy vết: BR13.1, NFR14.7.
- [x] **Step 3 — Nối kiểm trùng và `ensureTableKeys` vào vận hành.**
  - `scripts/db-migrate.ts`: trong `migrateWithBackup`, khi còn migration chờ, chạy kiểm trùng trước (có trùng thì dừng, in tên, chưa sao lưu), rồi sao lưu `VACUUM INTO`, rồi migrate. `main` của script gọi `ensureTableKeys` sau cùng, kể cả khi không có migration chờ; thất bại thì thoát mã lỗi.
  - `scripts/demo.ts`: gọi `ensureTableKeys` sau `migrateWithBackup`; thất bại thì dừng, không khởi động máy chủ.
  - `apps/server/src/server.ts` (`startServer`): gọi `ensureTableKeys` trước khi nhận yêu cầu như chốt chặn cuối; thất bại thì ném lỗi.
  - Test: `scripts/test/db-migrate.test.ts` (trùng tên thì dừng trước khi sao lưu; không migration chờ vẫn chạy `ensureTableKeys`).

  Truy vết: NFR14.7, NFR14.2.
- [x] **Step 4 — `packages/contracts`.**
  - Bảng `x-roles` (`roles.ts`): thêm `PUT /admin/shop/logo`, `DELETE /admin/shop/logo`, `GET /admin/tables` cho `[SuperAdmin, Manager]`; đổi `PUT /admin/shop` sang JSON; `GET /uploads/{file}` công khai. Cập nhật `contract-summary.md` ở các dòng tương ứng (NFR6.10).
  - `BODY_LIMITS` (khóa `"METHOD template"`, mặc định `MAX_BODY_BYTES`, ngoại lệ route logo `LOGO_BODY_BYTES` = 2 MB + 64 KB) và hằng `HARD_BODY_CAP` = 4 MB (NFR6.16, NFR6.7).
  - `UPLOAD_PREFIXES` = `{ logo: "logo-" }` (NFR6.15).
  - Schema TypeBox (`schemas.ts`): `CreateAccountBody` (`username` khớp `^[a-z0-9._]{3,40}$`, `displayName` 1–60, `role`, `password` 8–128), `PatchAccountBody` (đúng một trong `role`, `status`, `newPassword`), `UpdateShopBody`, `CreateTableBody`, `PatchTableBody`; mã lỗi `TABLE_NAME_TAKEN`, `USERNAME_TAKEN` (thông điệp "This username is taken."); sự kiện `AccountAccessChanged` trong `events.ts` (BR11.8, BR11.9, BR11.10, NFR6.12).
  - Test: `packages/contracts/test/contracts.test.ts` (bảng `x-roles` có mọi route mới; `PatchAccountBody` từ chối 0 hoặc 2 trường).

  Truy vết: AC1.5.1–AC1.5.3, BR11.8–BR11.10, BR12.2, NFR6.7, NFR6.10, NFR6.12, NFR6.15, NFR6.16.
- [x] **Step 5 — Cấu hình `UPLOADS_DIR`.**
  - `apps/server/src/config.ts`: thêm `UPLOADS_DIR` (mặc định `data/uploads`) vào `CONFIG_VARS` và schema; `startServer` nhận `uploadsDir` trong `config` cùng với `database`.
  - `scripts/public-env.txt`, `.env.example`: thêm `UPLOADS_DIR`.
  - Test: `apps/server/test/config.test.ts` (mặc định và ghi đè; tên biến trong `public-env.txt`).

  Truy vết: NFR6.14, NFR8.6.

## Sửa mã U1: ApiLayer

- [x] **Step 6 — `readLimited` và giới hạn thân theo route (sửa mã U1).**
  - `apps/server/src/api/limited-body.ts`: `readLimited(request, limit)` đọc `request.body` theo luồng, cộng dồn byte, hủy luồng khi vượt `limit` (kể cả thân chunked không có `Content-Length`).
  - `apps/server/src/api/app.ts`: bước 1 tra `BODY_LIMITS` theo method và route; `Content-Length` vượt giới hạn thì route thường trả 413 `PAYLOAD_TOO_LARGE`, route logo trả 400 `VALIDATION_FAILED` trên `fields.logo`.
  - `apps/server/src/api/pipeline.ts`: `readBody` dùng `readLimited` thay `request.text()`.
  - `apps/server/src/server.ts`: `maxRequestBodySize` = `HARD_BODY_CAP`.
  - Test: `apps/server/test/body-limit.test.ts` (64 KB + 1 byte là 413, kể cả chunked; thân lớn hơn trần bị Bun từ chối; bộ nhớ không phình bằng thân lớn) và chạy lại toàn bộ test U1.

  Truy vết: AC1.2.3, BR12.2, NFR6.7, NFR6.16.
- [x] **Step 7 — `RouteDef`: `bodyKind`, `prepare`, `cleanup`, `idempotency: false` (sửa mã U1).**
  - `pipeline.ts`: thêm `bodyKind?: "json" | "multipart"`, `prepare?`, `cleanup?`, `idempotency?: false | IdempotencyOptions`, và `ctx.prepared`. `bodyKind: "multipart"` bỏ qua `readBody` và `validate`; `prepare` chạy sau `authenticate` và `authorize`, trước giao dịch; `cleanup(prepared)` chạy khi `write` hoặc commit lỗi.
  - `idempotency.ts`: với `idempotency: false`, `runIdempotent` chỉ mở `writeTx`, đọc lại actor (NFR5.1) rồi gọi `write`, không đọc hay ghi bảng khóa và không yêu cầu `Idempotency-Key`.
  - Test: `apps/server/test/pipeline-routes.test.ts` (khách chưa đăng nhập không đẩy được thân 2 MB vào bộ nhớ; `cleanup` chạy khi lỗi; actor đọc lại trong giao dịch; route `idempotency: false` không cần khóa) và chạy lại `idempotency.test.ts` của U1.

  Truy vết: BR11.10, NFR4.3, NFR4.4, NFR4.5, NFR5.1, NFR6.16.

## Khối nghiệp vụ

- [x] **Step 8 — StaffAccess quản trị.**
  - `packages/core/src/staff-access/admin.ts`: `listAccounts`, `createAccount` (băm mật khẩu trước giao dịch, chuẩn hóa tên bằng `trim` và chữ thường, kiểm trùng, chèn), `patchAccount` (đúng một thay đổi) và `assertCanManage(actor, target, change)` là hàm thuần, gọi bên trong `writeTx` sau khi đọc lại hàng đích (BR11.1, BR11.3, BR11.4, BR11.10).
  - Khóa và đặt lại mật khẩu thu hồi mọi `StaffSession` trong cùng giao dịch (BR11.6, BR11.7); mọi thay đổi vai trò, khóa, đặt lại mật khẩu đẩy `AccountAccessChanged` vào `tx.events`.
  - Phản hồi dựng từ danh sách trường cho phép (`staffAccountId`, `username`, `displayName`, `role`, `status`, `isOwner`, `createdAt`) (NFR6.12).
  - Test: `packages/core/test/staff-access-admin.test.ts` (ma trận vai trò người thao tác × loại đích × loại thay đổi từ một bảng dữ liệu; tên trùng viết hoa; chủ không bị đổi hay khóa; không tự thao tác; thu hồi phiên; đặt lại mật khẩu).

  Truy vết: AC1.5.1–AC1.5.5, AC1.1.5, BR11.1–BR11.10, NFR6.9, NFR6.11, NFR6.12.
- [x] **Step 9 — ShopProfile ghi: thông tin quán và logo.**
  - `packages/core/src/shop-profile/update.ts`: `updateShop(tx, body)` thay thế bốn trường (BR12.1; điện thoại và địa chỉ rỗng nghĩa là xóa).
  - `packages/core/src/shop-profile/logo.ts`: `sniffImage(bytes)` theo chữ ký đầu file (PNG, JPEG, WebP, SVG phải mở đầu bằng phần tử `svg`, từ chối DOCTYPE có thực thể) (BR12.2, NFR6.14); `prepareLogo(bytes, uploadsDir)` ghi file tạm rồi đổi tên thành `logo-<32 hex>.<ext>`; `setLogo(tx, prepared)` cập nhật `logoPath`, `logoMime`, tăng `logoVersion` và đẩy việc xóa file cũ vào `tx.afterCommit`; `clearLogo(tx)` (BR12.7); `cleanupLogo(prepared)`.
  - `getShop` (`packages/core/src/shop-profile/index.ts`): trả URL `/uploads/{logoPath}?v={logoVersion}`; nếu file không còn thì trả không có logo và ghi một cảnh báo mỗi lần khởi động (BR12.5, NFR8.6).
  - `purgeOrphanLogos(db, uploadsDir)`: xóa file `logo-*` và `.tmp` không được `ShopSettings` tham chiếu; chỉ chạy khi thư mục uploads ghép đôi với cơ sở dữ liệu đang mở; chỉ chạm tiền tố `logo-` từ `UPLOAD_PREFIXES`.
  - Test: `packages/core/test/shop-profile.test.ts` (mỗi định dạng; file `.exe` đổi đuôi `.png` bị từ chối; 3 MB; SVG có `<script>` vẫn là SVG hợp lệ nhưng chỉ phục vụ qua `<img>`; thay logo xóa file cũ; lỗi giữa chừng giữ logo cũ; dọn mồ côi không đụng file tiền tố khác; `logoPath` trỏ file thiếu thì không có logo).

  Truy vết: AC1.2.1–AC1.2.4, BR12.1–BR12.7, NFR4.4, NFR6.14, NFR8.6.
- [x] **Step 10 — FloorPlan ghi và `staffState` dùng tên chụp (sửa mã U1).**
  - `packages/core/src/floor-plan/admin.ts`: `listAdminTables` (kèm `openSessionCount`), `createTable`, `patchTable` (đổi tên, số ghế, khu vực mọi lúc, trừ bàn đã lưu trữ), `deleteTable` (còn phiên mở thì `CONFLICT_IN_USE`; chưa từng có phiên thì xóa thật; có lịch sử thì lưu trữ) (BR13.1–BR13.4, BR13.6).
  - `staffState` của U1: dùng `tableNameSnapshot` của `TableSession` thay cho tra tên bàn hiện tại (BR13.2).
  - Test: `packages/core/test/floor-plan-admin.test.ts` (trùng tên không phân biệt hoa thường và dấu cách; bàn lưu trữ cho dùng lại tên; xóa ba nhánh; phiên giữ tên đã chụp sau khi đổi tên; bàn lưu trữ ẩn khỏi danh sách) và chạy lại test lịch sử phiên của U1.

  Truy vết: AC1.3.1–AC1.3.4, BR13.1–BR13.6, NFR2.9.

## Realtime và route

- [x] **Step 11 — Realtime: thu hồi quyền trên kênh SSE (sửa mã U1).**
  - `apps/server/src/realtime/index.ts`: đăng ký `AccountAccessChanged`; xử lý sau commit bằng cách đọc lại tài khoản rồi phiên của các kết nối thuộc tài khoản đó và đóng kênh không còn hợp lệ.
  - Nhịp heartbeat 15 giây: một truy vấn nối `staff_session` (theo băm token của các kết nối) với `staff_account`, kiểm phiên chưa hết hạn hoặc thu hồi, tài khoản `active`, vai trò nằm trong `CHANNEL_ROLES` của loại kênh; không đạt thì đóng. Bảng `CHANNEL_ROLES` dùng chung với lúc mở kênh.
  - Ghi `realtime.channel-closed` với `reason` (`locked`, `role-changed`, `session-ended`) (NFR14.10).
  - Test: `apps/server/test/realtime-revoke.test.ts` (khóa đóng kênh ngay sau commit; đổi vai trò đóng kênh không còn quyền; chốt chặn heartbeat đóng khi sự kiện bị lỡ; một truy vấn mỗi nhịp bất kể số kết nối) và chạy lại `realtime.test.ts`.

  Truy vết: AC1.1.5, BR11.5, NFR2.2, NFR5.2, NFR6.13, NFR8.4, NFR14.10.
- [x] **Step 12 — Route quản trị và `/uploads`.**
  - `apps/server/src/api/routes.ts`: `GET` và `POST /admin/accounts`, `PATCH /admin/accounts/{id}`; `PUT /admin/shop` (JSON); `PUT /admin/shop/logo` (`bodyKind: "multipart"`, `prepare`, `cleanup`, `idempotency: false`); `DELETE /admin/shop/logo`; `GET /admin/tables`, `POST /admin/tables` (có Idempotency), `PATCH` và `DELETE /admin/tables/{id}`. `POST` tạo giữ khóa `Idempotency-Key`; các route còn lại `idempotency: false`.
  - `apps/server/src/api/uploads.ts`: `GET /uploads/:file`, công khai, mẫu tên dựng từ `UPLOAD_PREFIXES`, kiểm lại đường dẫn bắt đầu bằng `uploadsDir + sep`, `Content-Type` suy từ phần đuôi, header `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=31536000, immutable`, và `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` cho SVG (NFR6.15). Đi qua `handle` của `app.ts` nên có dòng nhật ký `request`.
  - `startServer`: tạo `uploadsDir` nếu thiếu, gọi `purgeOrphanLogos` khi đã ghép đôi.
  - Test: `apps/server/test/admin-routes.test.ts` (bảng `x-roles` cho mọi route mới × mọi vai trò kể cả khách và chưa đăng nhập; mã trạng thái và lỗi theo trường; gửi lại `POST` cùng khóa không tạo bản thứ hai), `apps/server/test/uploads.test.ts` (path traversal, tên sai mẫu, header, SVG chỉ có CSP sandbox, 404).

  Truy vết: AC1.2.1–AC1.2.4, AC1.3.1–AC1.3.4, AC1.5.1–AC1.5.5, BR12.2, BR12.3, NFR2.5–NFR2.7, NFR4.5, NFR6.10, NFR6.15.
- [x] **Step 13 — Nhật ký thao tác quản trị.**
  - `apps/server/src/api/admin-log.ts`: sau commit ghi `admin.action` với `action` theo bảng ở `observability-design.md` mục 1 (`account.create`, `account.role-change`, `account.lock`, `account.unlock`, `account.password-reset`, `shop.update`, `shop.logo-set`, `shop.logo-clear`, `table.create`, `table.update`, `table.delete`, `table.archive`). `shop.update` chỉ ghi tên trường đã đổi.
  - Test: `apps/server/test/admin-log.test.ts` (đúng một dòng mỗi thao tác đã commit; thao tác hoàn tác hay bị từ chối không có dòng; quét toàn bộ nhật ký không thấy mật khẩu thử, nội dung logo, số điện thoại, địa chỉ, tên quán).

  Truy vết: NFR6.12, NFR7.3, NFR7.4, NFR14.5, NFR14.8, NFR14.9.

## Giao diện

- [x] **Step 14 — `packages/ui`: thành phần form dùng chung.**
  - `packages/ui/src/field.tsx`: `Field` (nhãn gắn `htmlFor`, lỗi dưới ô trong phần tử `aria-describedby`, cảnh báo có biểu tượng và chữ), `ContrastWarning`, hộp thoại gốc `<dialog>`; hàm thuần `contrastRatio(hex, "#ffffff")` theo công thức WCAG (BR12.4).
  - Mọi phần tử tương tác có `data-testid` và vùng chạm ≥ 44 px (NFR9.2, NFR10.2).
  - Test: `packages/ui/test/contrast.test.ts` (các cặp màu đã biết; ngưỡng 4,5) và `packages/ui/test/field.test.tsx`.

  Truy vết: AC1.2.4, BR12.4, NFR9.2, NFR10.2.
- [x] **Step 15 — Client API và lỗi phiên.**
  - `apps/web/src/lib/api.ts`: client gói thêm `PUT`, `DELETE`, multipart; 401 `SESSION_EXPIRED` phát một sự kiện cho hộp thoại thay vì chuyển trang.
  - `apps/web/src/lib/admin.ts`: hàm gọi cho tài khoản, quán, logo, bàn.

  Truy vết: AC1.1.4, BR14.1.
- [x] **Step 16 — Hộp thoại "Session expired" (khung `_staff`).**
  - `apps/web/src/routes/_staff.tsx` và `apps/web/src/components/session-expired-dialog.tsx`: hộp thoại có ô tên đăng nhập và mật khẩu; đăng nhập cùng tài khoản thì đóng và giữ nguyên trang và form; tài khoản khác thì tải lại theo vai trò mới; sai thì hiện "Wrong username or password" và giữ mở.
  - Test: `apps/web/test/session-expired.test.tsx`.

  Truy vết: AC1.1.4, BR14.1.
- [x] **Step 17 — Màn A1 (tài khoản).**
  - `apps/web/src/routes/_staff.a1.tsx`: bảng tài khoản trong phạm vi người xem, "Add account" với ô chọn vai trò chỉ gồm vai trò được tạo, thao tác trên từng dòng (đổi vai trò, khóa hoặc mở khóa, đặt lại mật khẩu); "This username is taken." dưới ô tên đăng nhập và giữ các ô khác; 403 hiện "You don't have access".
  - Test: `apps/web/test/a1.test.tsx`.

  Truy vết: AC1.5.1–AC1.5.5, BR11.1, NFR10.2.
- [x] **Step 18 — Màn M8 (thông tin quán) và theme.**
  - `apps/web/src/routes/_staff.m8.tsx` (đăng ký trong cây route): form tên, điện thoại, địa chỉ, màu chính kèm `ContrastWarning` (vẫn cho lưu), vùng Upload (kiểm `file.size` trước khi gửi, xử lý cả 413 như lỗi logo, xem trước bằng `URL.createObjectURL`), nút bỏ logo; gửi hai yêu cầu độc lập; lỗi logo hiện dưới ô Upload.
  - `apps/web/src/routes/__root.tsx`: loader gốc lấy `GET /shop` cùng lượt dựng trang, áp màu chính thành biến CSS trên phần tử gốc, dùng lại dữ liệu khi điều hướng nội bộ; sau khi lưu M8 thì làm mới loader gốc một lần. Chưa có cài đặt thì "My Restaurant" và chữ cái đầu làm logo; logo chỉ qua `<img>`.
  - `apps/web/src/routes/c6.tsx`: ẩn dòng liên hệ khi điện thoại rỗng.
  - Test: `apps/web/test/m8.test.tsx`, `apps/web/test/theme.test.tsx` (đúng một `GET /shop` mỗi lần tải trang).

  Truy vết: AC1.2.1–AC1.2.4, BR12.1–BR12.7, NFR2.8, NFR11.2.
- [x] **Step 19 — Màn M7 (bàn) và M1.**
  - `apps/web/src/routes/_staff.m7.tsx`: bảng bàn kèm số phiên đang mở, thêm, sửa, xóa; "Close all sessions on this table first" khi 409; kết quả `deleted` hay `archived`.
  - `apps/web/src/routes/_staff.m1.tsx`: đọc danh sách từ `GET /tables` như U1; bàn lưu trữ ẩn; tải lại danh sách khi mở màn và sau thao tác.
  - Test: `apps/web/test/m7.test.tsx`.

  Truy vết: AC1.3.1–AC1.3.4, BR13.1–BR13.6, NFR10.2.

## Kiểm chứng và tài liệu

- [x] **Step 20 — Test tích hợp e2e và không hồi quy U1.**
  - Mở rộng `apps/server/test/e2e/skeleton.test.ts` hoặc thêm `apps/server/test/e2e/admin.test.ts`: Quản lý tạo Phục vụ, đặt tên bàn, đổi logo; Phục vụ đăng nhập mở phiên; Quản lý khóa Phục vụ, kênh SSE đóng và yêu cầu kế tiếp bị 401; đổi tên bàn không đổi tên trên phiên cũ.
  - `apps/server/test/verify-isolation.test.ts`: khẳng định chạy bộ test không đụng `data/uploads/` thật (mọi test truyền thư mục uploads tạm cùng cơ sở dữ liệu tạm).
  - Chạy lại `bun run verify` và `scripts/latency-report.ts` trên ca demo, so với U1 (NFR2.9).

  Truy vết: AC1.1.5, NFR2.1, NFR2.2, NFR2.9, NFR6.13, NFR8.6.
- [x] **Step 21 — Dữ liệu mẫu và tài liệu vận hành.**
  - `packages/core/src/demo-setup/data.ts`: giữ bản ghi quán mẫu; không thêm dữ liệu thật.
  - Ghi chú vận hành trong `memory.md` của stage và trong mục cuối của `code-summary.md`: sao chép `data/uploads/` khi sao lưu hay khôi phục, thứ tự migration, quay lui qua migration phải khôi phục cơ sở dữ liệu (`cicd-pipeline.md`).

  Truy vết: NFR14.2, NFR14.6.
- [x] **Step 22 — Tóm tắt code, kiểm chứng cuối.**
  - Viết `code-summary.md` và `source-manifest.json` như U1; điền `traceability.json` với các bước đã làm.
  - Chạy `bun run verify` (Biome, `tsc --noEmit`, `bun test`, build, quét bí mật) và ghi kết quả.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:ea460ab977b8a1c8f41054ce5355b0cda7d554e70eed656960b92168b8d41300",
  "contract_sha256": "sha256:50214350b70f8eefeffe5e0b96ade37a5e13afc3555f4648ee7ac223a5b7f6ad"
}
```
