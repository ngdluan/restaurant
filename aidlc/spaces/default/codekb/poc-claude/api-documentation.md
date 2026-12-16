# API Documentation

REST dưới tiền tố `/api` (Elysia); schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS` (`originAllowed`, apps/server/src/api/app.ts). Intent `table-qr-popup-login-tab` (phân tích) chưa đổi API.

## Bề mặt phục vụ web
- `GET /health` (cũng `/api/health`).
- Thứ tự khớp trong `createApi`: `/api/*` -> 404 envelope -> `GET /uploads/:file` -> `app.all("*")` (GET/HEAD cho `web.fetch`).
- Cổng 3000 mặc định, hostname 127.0.0.1, `idleTimeout` 60 s.

## Nhóm route (apps/server/src/api)
- Công khai: `GET /health`, `GET /shop`, `POST /auth/login`, `POST|GET /join/{code}`.
- Auth: `POST /auth/logout`, `GET /auth/me`.
- Hồ sơ của người gọi: `PUT /me/password`, `PUT|DELETE /me/avatar`.
- Admin: `/admin/accounts`, `/admin/permissions`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`, `/admin/categories`, `/admin/dishes`, `/admin/ingredients`.
- Phiên và giỏ, khác: `/tables`, `/sessions...`, `GET /menu`, `/recommendations/*`, `/realtime/*`.

## Bàn, phiên, mã mời và đăng nhập (đã kiểm ở intent `table-qr-popup-login-tab`; routes.ts 101-208, 336-441; `X_ROLES` ở contracts/roles.ts)
| Route | Quyền | Thân / kết quả | Ghi chú |
|---|---|---|---|
| `POST /auth/login` | công khai | `LoginBody {username 1-40, password 1-128}` -> 200 `Me` + cookie `staff_session` (12 giờ) | `StaffAccess.login`: username trim + chữ thường; `LoginLimiter`; mọi lỗi `WRONG_CREDENTIALS`; tài khoản không mật khẩu hoặc vai trò không phải nhân viên không đăng nhập được; web gọi với `key: null` |
| `GET /tables` | SA, M, W | `TableView[] {tableId, name, seats, area, openSessions: Session[]}` (kèm số yêu cầu hủy chờ mỗi phiên, `core.views.tables`) | M1 đọc lại khi `seq` kênh `staff` đổi |
| `GET /admin/tables` | SA, M | `AdminTableView[] {tableId, name, seats, area, openSessionCount}` | M7 |
| `POST /admin/tables`, `PATCH|DELETE /admin/tables/{tableId}` | SA, M | tạo 201; xóa trả `{result: "deleted"|"archived"}` | lỗi `TABLE_NAME_TAKEN`, `CONFLICT_IN_USE` |
| `POST /sessions` | SA, M | `{tableId}` -> 201 `OpenSessionResult {session: {sessionId, tableId, label, status, openedAt}, joinUrl, expiresAt}` | `openSession`: nhãn `<tên bàn>-<chữ cái nhỏ nhất chưa dùng>` (A, B, ..., AA); tạo giỏ (hook) và mã mời đầu; `emit session.opened` tới kênh `staff`; replay Idempotency-Key trả `session` cũ + mã MỚI |
| `POST /sessions/{sessionId}/join-codes` | SA, M, W, G | không thân -> 201 `JoinCodeResult {joinUrl, expiresAt}` | thiết bị khách chỉ cho phiên của mình; phiên đóng -> `SESSION_CLOSED`; ghi `opLog invite.create`; giới hạn tốc độ riêng (10/phút theo ghi chú ở `_guest.c7.tsx`); replay cũng cấp mã mới |
| `GET /join/{code}` | công khai | `JoinInfo {shopName, sessionId, label, codeState valid|used|expired|invalidated, currentSessionLabel, alreadyInSession, deviceLabel?}` | không dùng mã (BR3.4); cookie `guest_device` chỉ để biết đã vào phiên chưa |
| `POST /join/{code}` | công khai | `JoinBody {leaveCurrent?}` -> 200 `{sessionId, label, deviceLabel}` + cookie `guest_device` (mới) | Idempotency theo hash mã (R-10); lỗi `NOT_FOUND`, `SESSION_CLOSED`, `JOIN_CODE_EXPIRED`, `JOIN_CODE_USED`, `SESSION_SWITCH_REQUIRED {currentSessionLabel}`; một thiết bị thắng (cập nhật có điều kiện `used_at IS NULL`) |
`joinUrl` = `joinBaseUrl(config)` + `/join/<code>`; `joinBaseUrl` = `PUBLIC_BASE_URL` hoặc `http://localhost:<port>` (rơi về localhost âm thầm). Mã thô chỉ có trong phản hồi, DB chỉ lưu SHA-256.

Bảng DB liên quan: `dining_table {table_id PK, name, name_key, seats, area, archived, open_session_count, has_session_history}` (duy nhất `name_key` khi chưa archived); `table_session {session_id PK, table_id FK, table_name_snapshot, label, status open|closed, opened_at, opened_by FK user, closed_at}` (duy nhất `(table_id, label)` khi `open`); `guest_device {guest_device_id PK, session_id FK, device_token_hash UNIQUE, joined_at, last_seen_at, left_at, user_id FK NULL}`; `join_code {join_code_id PK, session_id FK, token_hash UNIQUE, created_by_kind staff|device, created_by_id, created_at, expires_at, used_at, used_by_device_id, invalidated_at}`. Không có cột hay route cho "mã ngắn".

## Lời gọi của màn khách (lần quét trước, `customer-ui-polish`)
| Hành động | Lời gọi | Gọi từ | Lỗi được xử lý |
|---|---|---|---|
| Tên/logo quán | `GET /shop` (công khai) -> `ShopProfile {name, logoUrl, phone, address, primaryColor "#RRGGBB"}` | `loadShopOnce` (`lib/shop.tsx`); lỗi -> `DEFAULT_SHOP` | |
| Sửa số lượng/ghi chú dòng giỏ | `PATCH /sessions/{sessionId}/cart/lines/{cartLineId}` `{quantity?, note?}` | `CartPanel.change` | `CART_LINE_REMOVED`, `SESSION_CLOSED` -> `/c6` |
| Xóa dòng giỏ | `DELETE /sessions/{sessionId}/cart/lines/{cartLineId}` | `CartPanel.remove` | như trên |
| Thêm gợi ý vào giỏ | `POST /sessions/{sessionId}/cart/lines {dishId, quantity: 1}` | `CartPanel.addSuggested` | |
| Gửi đơn | `POST /sessions/{sessionId}/orders {cartVersion}` + `Idempotency-Key` | `CartPanel.confirmSend` | `CART_CHANGED`, `DISH_UNAVAILABLE`, `SESSION_CLOSED` |
| Hủy món `New` | `POST /items/{id}/cancel {expectedStatus: "New", version}` | `OrdersPanel.cancel` | `STATUS_CONFLICT`, `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED` |
| Yêu cầu hủy | `POST /items/{id}/cancel-requests {expectedStatus, version, note?}` | `OrdersPanel.request` | như trên |
| Rút yêu cầu hủy | `POST /cancel-requests/{id}/withdraw {}` | `OrdersPanel.withdraw` | |
| Trạng thái trực tiếp | SSE kênh `session:<id>` qua `useRealtime` | `GuestLayout` | `session-closed` -> `/c6` |
Giá là số nguyên VND (`MoneySchema`).

## Client web của các màn admin (intent `admin-page-layout`, quét trước)
| Màn | Lời gọi `adminApi` (lib/admin.ts) | Dùng ở |
|---|---|---|
| Table setup M7 | `listTables`, `createTable(body)`, `patchTable(id, body)`, `deleteTable(id)`; `body = {name, seats: number\|null, area: string\|null}` | `routes/_staff.m7.tsx`; lỗi `TABLE_NAME_TAKEN` (409), `CONFLICT_IN_USE`, 403 -> `FORBIDDEN_TEXT`, 400 -> `fieldErrors` |
| Ingredients M6 | `listIngredients`, `createIngredient`, `patchIngredient`, `deleteIngredient`, ảnh | `routes/_staff.m6.tsx` |
| Menu M4 | `listCategories`, `createCategory`, `patchCategory`, `deleteCategory`, `listDishes`, `deleteDish`, `aiFillCategory`, ảnh | `routes/_staff.m4.tsx` |
| Users M9 / A1 | `listAccounts`, `createAccount`, `patchAccount`, `getPermissions`, `setPermissions` | `accounts-screen.tsx`, `_staff.m9.tsx` |
Danh sách lấy TRỌN BỘ một lần; tìm, lọc, sắp xếp, phân trang chạy phía client (`QueryTable`). `adminApi` còn có `updateProfile`, `getShop/updateShop/setLogo/clearLogo`, `searchPixabay/importPixabay`. Màn M1 không qua `adminApi`: gọi `api` trực tiếp (`GET /tables`, `POST /sessions`).

## Xác thực, hồ sơ, tài khoản (lần quét trước, `profile-account-redesign`; `login` đọc lại ở lần này)
| Route | Ghi chú |
|---|---|
| `POST /auth/logout` (204), `GET /auth/me` | `Me {staffAccountId, displayName, role, home, username, email, avatarSource, avatarUrl, permissions[]}`; `home` ∈ K1, M1, W1, A1 |
| `PUT /me/password` (204, `idempotency: false`) | `ChangePasswordBody {currentPassword, newPassword 8-128}`; thu hồi các phiên khác; giới hạn 5 lần sai/phút |
| `PUT /me/avatar` (thân thô), `DELETE /me/avatar` | trả `Me` mới |
| `GET /admin/accounts`, `POST /admin/accounts` (201), `PATCH /admin/accounts/{id}` | quyền `users.manage`; đọc lại routes.ts và schemas.ts trước khi dựa vào |
| `GET|PUT /admin/permissions` | quyền `permissions.manage`; ma trận role x permission |
| `GET /uploads/:file` | công khai; tên `<prefix><32hex>[-wN].<ext>`; `nosniff`, cache immutable |
Quyền: bảng `X_ROLES` (packages/contracts/src/roles.ts) theo "METHOD path" -> `SA|M|W|K|G`, cộng ma trận quyền. Thêm route mới phải thêm hàng `X_ROLES`; thiếu hàng là 403; danh sách route công khai nằm cạnh (`POST /auth/login`, `GET /join/{code}`...).
Pipeline (pipeline.ts): kiểm Origin -> giới hạn tốc độ -> idempotency -> `authenticate` -> `authorize` -> `prepare` (ngoài giao dịch) -> `write` trong giao dịch.

## Route quản trị thực đơn (apps/server/src/api/menu-routes.ts, kiểm ở 40a5050, chưa quét lại)
- `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{id}`, `PUT|DELETE .../image`, `POST /admin/categories/ai-fill`; `GET|POST /admin/ingredients`, `PATCH|DELETE /admin/ingredients/{id}`, `PUT|DELETE .../image`; `GET|POST /admin/dishes`, `PATCH|DELETE /admin/dishes/{id}`, gallery ảnh món, `POST /admin/dishes/ai-fill`; `GET /admin/images/pixabay`, `POST /admin/images/pixabay/import`.
- Vai trò `SA`, `M`; lỗi từng trường qua `details.fields` (client `fieldErrors`); trùng tên `NAME_TAKEN`; xoá khi còn dùng `CONFLICT_IN_USE`.
- Hằng ảnh (contracts/index.ts): 5 MB, `DISH_IMAGE_WIDTHS` [400, 800, 1200], WebP quality 80.

## Cách web gọi API
- Client duy nhất: `api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin `/api`, cookie; ghi mang `Idempotency-Key` (trừ `key: null`), lỗi mạng thử lại một lần cùng key; lỗi `ApiError {status, code, message, details, requestId}`; 401 trên route nhân viên (ngoài `/auth/login|me|logout`) mở hộp thoại hết phiên.
- `useAsync(load, key)` nạp một lần, có `reload()`.

## Route bếp và SSE (rút gọn, không đổi)
`GET /kitchen/board`; `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT`. SSE `GET /realtime/stream`, envelope `epoch`, `seq`.
