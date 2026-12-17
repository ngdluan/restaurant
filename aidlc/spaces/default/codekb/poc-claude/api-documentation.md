# API Documentation

REST dưới tiền tố `/api` (Elysia); schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS` (`originAllowed`, apps/server/src/api/app.ts). Intent `share-popup-fit` (phân tích) KHÔNG đổi API: lỗi thuần giao diện (kích thước, xếp lớp, cách đóng của `Dialog`); popup vẫn dùng `POST /sessions/{sessionId}/join-codes` như cũ.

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

## Mã mời của phiên: ai được gọi và trả gì (đã kiểm ở intent `guest-table-menu`; routes.ts ~133-195, ~435-452; `X_ROLES` ở contracts/roles.ts; shallow ở lần quét này)
| Route | Quyền | Thân / kết quả | Ghi chú |
|---|---|---|---|
| `POST /sessions/{sessionId}/join-codes` | SA, M, W, G (`auth: "any"`) | không thân -> 201 `JoinCodeResult {joinUrl, shortCode, expiresAt}` | thiết bị khách chỉ cho phiên của mình (`createJoinCode`: `actor.kind === "device" && actor.sessionId !== sessionId` -> `FORBIDDEN`; ApiLayer cũng từ chối phiên khác bằng 403); phiên đóng -> `SESSION_CLOSED`; ghi `opLog invite.create`; giới hạn riêng `JOIN_CODES_PER_MINUTE` theo `jc:<kind>:<id>` (429 + Retry-After); replay Idempotency-Key cấp mã MỚI (`replayWithNewCode`); `joinUrl` = `joinBaseUrl(config)/join/<code>`, mã ngắn 6 ký tự của cùng mã một lần |
| `POST /sessions` | SA, M | `{tableId}` -> 201 `{session, joinUrl, shortCode, expiresAt}` | mã đầu tiên của phiên mới |
| `GET /join/{code}` | công khai | `JoinInfo {shopName, sessionId, label, codeState, currentSessionLabel, alreadyInSession, deviceLabel?}` | `{code}` là mã dài hoặc mã ngắn (`findCode` theo độ dài <= `SHORT_CODE_MAX_INPUT`); tra mã ngắn bị giới hạn `SHORT_CODE_LOOKUPS_PER_MINUTE` toàn server; không dùng mã (BR3.4) |
| `POST /join/{code}` | công khai | `JoinBody {leaveCurrent?}` -> 200 `{sessionId, label, deviceLabel}` + cookie `guest_device` | Idempotency theo hash mã; lỗi `NOT_FOUND`, `SESSION_CLOSED`, `JOIN_CODE_EXPIRED`, `JOIN_CODE_USED`, `SESSION_SWITCH_REQUIRED`; một thiết bị thắng |

Kết luận cho khách: một khách đã vào phiên có thể tự lấy QR, liên kết và mã ngắn của chính phiên mình bằng một lời gọi; không cần endpoint "đọc thông tin mời" mới. Mỗi lần gọi tạo một mã thật (mã cũ chưa dùng vẫn hợp lệ), nên popup tái dùng mã còn hạn trong `sessionStorage` (`loadJoin`). Tên bàn của khách có sẵn ở client (`GuestContext.label`, `GuestSessionInfo.label`).

`joinBaseUrl` = `PUBLIC_BASE_URL` hoặc `http://localhost:<port>` (rơi về localhost âm thầm). Mã thô chỉ có trong phản hồi; DB chỉ lưu SHA-256 (`join_code.token_hash`) cùng `short_code` (unique index `join_code_short_code`).

## Các route khác về bàn và đăng nhập (lần quét trước, `table-qr-popup-login-tab`; shallow)
| Route | Quyền | Ghi chú |
|---|---|---|
| `POST /auth/login` | công khai | `LoginBody {username 1-40, password 1-128}` -> 200 `Me` + cookie `staff_session` (12 giờ); `LoginLimiter`; mọi lỗi `WRONG_CREDENTIALS`; web gọi với `key: null` |
| `GET /tables` | SA, M, W | `TableView[] {tableId, name, seats, area, openSessions}`; M1 đọc lại khi `seq` kênh `staff` đổi |
| `GET /admin/tables`, `POST /admin/tables`, `PATCH|DELETE /admin/tables/{tableId}` | SA, M | lỗi `TABLE_NAME_TAKEN`, `CONFLICT_IN_USE`; xóa trả `{result: "deleted"|"archived"}` |

Bảng DB liên quan: `dining_table`, `table_session {session_id, table_id, label, status, opened_at, opened_by, closed_at}`, `guest_device {guest_device_id, session_id, device_token_hash UNIQUE, joined_at, last_seen_at, left_at, user_id NULL}`, `join_code {join_code_id, session_id, token_hash UNIQUE, short_code, created_by_kind staff|device, created_by_id, created_at, expires_at, used_at, used_by_device_id, invalidated_at}`.

## Lời gọi của màn khách (lần quét trước, `customer-ui-polish`; shallow)
| Hành động | Lời gọi | Gọi từ |
|---|---|---|
| Tên/logo quán | `GET /shop` -> `ShopProfile {name, logoUrl, phone, address, primaryColor}` | `loadShopOnce` (`lib/shop.tsx`); lỗi -> `DEFAULT_SHOP` |
| Sửa/xóa dòng giỏ | `PATCH|DELETE /sessions/{id}/cart/lines/{cartLineId}` | `CartPanel` |
| Thêm gợi ý vào giỏ | `POST /sessions/{id}/cart/lines {dishId, quantity: 1}` | `CartPanel.addSuggested` |
| Gửi đơn | `POST /sessions/{id}/orders {cartVersion}` + `Idempotency-Key` | `CartPanel.confirmSend`; lỗi `CART_CHANGED`, `DISH_UNAVAILABLE`, `SESSION_CLOSED` |
| Hủy món | `POST /items/{id}/cancel`, `/cancel-requests`, `/cancel-requests/{id}/withdraw` | `OrdersPanel` |
| Trạng thái trực tiếp | SSE kênh `session:<id>` | `GuestLayout` (`session-closed` -> `/c6`) |
Giá là số nguyên VND (`MoneySchema`).

## Client web của các màn admin (shallow)
`adminApi` (lib/admin.ts): `listTables/createTable/patchTable/deleteTable`, `listIngredients...`, `listCategories/listDishes...`, `listAccounts/createAccount/patchAccount`, `getPermissions/setPermissions`, `updateProfile`, `getShop/updateShop/setLogo/clearLogo`, `searchPixabay/importPixabay`. Danh sách lấy trọn bộ; tìm/lọc/sắp xếp/phân trang phía client. M1 gọi `api` trực tiếp.

## Xác thực, hồ sơ, tài khoản (shallow)
`POST /auth/logout`, `GET /auth/me` (`Me {staffAccountId, displayName, role, home, username, email, avatarSource, avatarUrl, permissions[]}`), `PUT /me/password` (204; thu hồi phiên khác; 5 lần sai/phút), `PUT|DELETE /me/avatar`, `GET|POST /admin/accounts`, `PATCH /admin/accounts/{id}`, `GET|PUT /admin/permissions`, `GET /uploads/:file` (công khai, `nosniff`).
Quyền: bảng `X_ROLES` (contracts/src/roles.ts) theo "METHOD path" -> `SA|M|W|K|G`; thêm route mới phải thêm hàng `X_ROLES` (thiếu là 403). Pipeline: Origin -> rate limit -> idempotency -> `authenticate` -> `authorize` -> `prepare` -> `write` trong giao dịch.

## Route quản trị thực đơn (menu-routes.ts; shallow)
`/admin/categories|ingredients|dishes` (CRUD, ảnh, `ai-fill`), `GET /admin/images/pixabay`, `POST /admin/images/pixabay/import`; vai trò SA, M; lỗi từng trường qua `details.fields`; ảnh 5 MB, `DISH_IMAGE_WIDTHS` [400, 800, 1200], WebP q80.

## Cách web gọi API
`api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin `/api`, cookie; ghi mang `Idempotency-Key` (trừ `key: null`), lỗi mạng thử lại một lần cùng key; `ApiError {status, code, message, details, requestId}`; 401 trên route nhân viên mở hộp thoại hết phiên. `useAsync(load, key)` nạp một lần, có `reload()`.

## Route bếp và SSE (rút gọn)
`GET /kitchen/board`; `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT`. SSE `GET /realtime/stream`, envelope `epoch`, `seq`.
