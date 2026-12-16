# API Documentation

REST dưới tiền tố `/api` (Elysia); schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS` (`originAllowed`, apps/server/src/api/app.ts). Intent `customer-ui-polish` chỉ đổi giao diện khách: không đổi API hay contracts.

## Bề mặt phục vụ web
- `GET /health` (cũng `/api/health`).
- Thứ tự khớp trong `createApi`: `/api/*` -> 404 envelope -> `GET /uploads/:file` -> `app.all("*")` (GET/HEAD cho `web.fetch`).
- Cổng 3000 mặc định, hostname 127.0.0.1, `idleTimeout` 60 s.

## Nhóm route (apps/server/src/api)
- Công khai: `GET /health`, `GET /shop`, `POST /auth/login`, `POST|GET /join/{code}`.
- Auth: `POST /auth/logout`, `GET /auth/me`.
- Hồ sơ của người gọi: `PUT /me/password`, `PUT|DELETE /me/avatar`.
- Admin: `/admin/accounts`, `/admin/permissions`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`, `/admin/categories`, `/admin/dishes`, `/admin/ingredients`.
- Phiên và giỏ, khác: `/sessions...`, `GET /menu`, `/recommendations/*`, `/realtime/*`.

## Lời gọi của màn khách (đã kiểm ở intent `customer-ui-polish`, phía web)
| Hành động | Lời gọi | Gọi từ | Lỗi được xử lý |
|---|---|---|---|
| Tên/logo quán | `GET /shop` (công khai) -> `ShopProfile {name, logoUrl: string\|null, phone, address, primaryColor "#RRGGBB"}` (`ShopProfileSchema`, schemas.ts 36-43; routes.ts 100-107) | `loadShopOnce` (`lib/shop.tsx`), một lần mỗi lần tải trang; lỗi -> `DEFAULT_SHOP` ("My Restaurant") | |
| Sửa số lượng/ghi chú dòng giỏ | `PATCH /sessions/{sessionId}/cart/lines/{cartLineId}` body `{quantity?, note?}` | `CartPanel.change` | `CART_LINE_REMOVED` (thông báo dòng), `SESSION_CLOSED` -> `/c6` |
| Xóa dòng giỏ | `DELETE /sessions/{sessionId}/cart/lines/{cartLineId}` | `CartPanel.remove` | như trên |
| Thêm gợi ý vào giỏ | `POST /sessions/{sessionId}/cart/lines {dishId, quantity: 1}` | `CartPanel.addSuggested` | |
| Gửi đơn | `POST /sessions/{sessionId}/orders {cartVersion}` + `Idempotency-Key` giữ lại sau lỗi mạng | `CartPanel.confirmSend` | `CART_CHANGED` ("Cart changed, please review"), `DISH_UNAVAILABLE` (`details.dishIds`), `SESSION_CLOSED` |
| Hủy món `New` | `POST /items/{id}/cancel {expectedStatus: "New", version}` | `OrdersPanel.cancel` | `STATUS_CONFLICT`, `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED` (vẽ lại từ `details.item`) |
| Yêu cầu hủy (Cooking/Ready) | `POST /items/{id}/cancel-requests {expectedStatus, version, note?}` | `OrdersPanel.request` | như trên |
| Rút yêu cầu hủy | `POST /cancel-requests/{id}/withdraw {}` | `OrdersPanel.withdraw` | |
| Trạng thái trực tiếp | SSE kênh `session:<id>` (`SessionChannelState`: `cart`, `items`, `availability`) qua `useRealtime` | `GuestLayout` | `stopReason` `session-closed` -> `/c6`; `unauthenticated`/`forbidden` -> banner |
Hình dạng dữ liệu dòng: `CartLine {cartLineId, dishId, dishName, unitPrice, quantity, note, addedBy{kind,label}}`; `OrderItemView {orderItemId, dishName, quantity, unitPrice, note, status New|Cooking|Ready|Served|Cancelled, orderedAt, version, cancelRequested, cancelRequest{requestedByLabel, note, cancelRequestId}, lastCancelDecision}`. Giá là số nguyên VND (`MoneySchema`).

## Client web của các màn admin (intent `admin-page-layout`, quét trước)
| Màn | Lời gọi `adminApi` (lib/admin.ts) | Dùng ở |
|---|---|---|
| Table setup M7 | `listTables`, `createTable(body)`, `patchTable(id, body)`, `deleteTable(id)`; `body = {name, seats: number\|null, area: string\|null}` | `routes/_staff.m7.tsx`; lỗi `TABLE_NAME_TAKEN` (409), `CONFLICT_IN_USE`, 403 -> `FORBIDDEN_TEXT`, 400 -> `fieldErrors` |
| Ingredients M6 | `listIngredients`, `createIngredient`, `patchIngredient`, `deleteIngredient`, ảnh | `routes/_staff.m6.tsx` |
| Menu M4 | `listCategories`, `createCategory`, `patchCategory`, `deleteCategory`, `listDishes`, `deleteDish`, `aiFillCategory`, ảnh | `routes/_staff.m4.tsx` |
| Users M9 / A1 | `listAccounts`, `createAccount`, `patchAccount`, `getPermissions`, `setPermissions` | `accounts-screen.tsx`, `_staff.m9.tsx` |
Danh sách lấy TRỌN BỘ một lần; tìm, lọc, sắp xếp, phân trang chạy phía client (`QueryTable`). `adminApi` còn có `updateProfile` (`PUT /me/profile`), `getShop/updateShop/setLogo/clearLogo`, `searchPixabay/importPixabay`.

## Xác thực, hồ sơ, tài khoản (lần quét trước, `profile-account-redesign`; phía server chưa đọc lại)
| Route | Ghi chú |
|---|---|
| `POST /auth/login` (public) | thân `LoginBodySchema {username<=40, password<=128}`; trả `Me` + `Set-Cookie staff_session` (HttpOnly, Secure, SameSite=Lax, 12 giờ); mọi lỗi là `WRONG_CREDENTIALS` |
| `POST /auth/logout` (204), `GET /auth/me` | `Me {staffAccountId, displayName, role, home, avatarSource, avatarUrl, permissions[]}` |
| `PUT /me/password` (204, `idempotency: false`) | `ChangePasswordBody {currentPassword, newPassword 8-128}`; thu hồi các phiên khác; giới hạn 5 lần sai/phút |
| `PUT /me/avatar` (thân thô), `DELETE /me/avatar` | trả `Me` mới |
| `GET /admin/accounts`, `POST /admin/accounts` (201), `PATCH /admin/accounts/{id}` | quyền `users.manage`; hình dạng body/view có thể đã đổi: đọc lại routes.ts và schemas.ts trước khi dựa vào |
| `GET|PUT /admin/permissions` | quyền `permissions.manage`; ma trận role x permission |
| `GET /uploads/:file` | công khai; tên `<prefix><32hex>[-wN].<ext>`; `nosniff`, cache immutable |
Quyền: bảng `X_ROLES` (packages/contracts/src/roles.ts) theo "METHOD path" -> `SA|M|W|K|G`, cộng ma trận quyền. Thêm route mới phải thêm hàng `X_ROLES`; thiếu hàng là 403.
Pipeline (pipeline.ts): kiểm Origin -> giới hạn tốc độ -> idempotency -> `authenticate` -> `authorize` -> `prepare` (ngoài giao dịch) -> `write` trong giao dịch.

## Route quản trị thực đơn (apps/server/src/api/menu-routes.ts, đã kiểm ở 40a5050, chưa quét lại)
- `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{id}`, `PUT|DELETE .../image`, `POST /admin/categories/ai-fill`; `GET|POST /admin/ingredients`, `PATCH|DELETE /admin/ingredients/{id}`, `PUT|DELETE .../image`; `GET|POST /admin/dishes`, `PATCH|DELETE /admin/dishes/{id}`, gallery ảnh món, `POST /admin/dishes/ai-fill`; `GET /admin/images/pixabay`, `POST /admin/images/pixabay/import`.
- Vai trò `SA`, `M`; lỗi từng trường qua `details.fields` (client `fieldErrors`); trùng tên `NAME_TAKEN`; xoá khi còn dùng `CONFLICT_IN_USE`.
- Hằng ảnh (contracts/index.ts): 5 MB, `DISH_IMAGE_WIDTHS` [400, 800, 1200], WebP quality 80.

## Cách web gọi API
- Client duy nhất: `api<T>(method, path, opts)` (apps/web/src/lib/api.ts): fetch cùng origin, cookie; ghi mang `Idempotency-Key` (trừ `key: null`), lỗi mạng thử lại một lần; lỗi `ApiError {status, code, message, details, requestId}`; 401 nhân viên mở hộp thoại hết phiên.
- `useAsync(load, key)` nạp một lần, có `reload()`; sau avatar, web gọi `useReloadMe`.

## Route bếp và SSE (rút gọn, không đổi)
`GET /kitchen/board`; `POST /items/{id}/advance|revert|remake`, `/cancel-requests/{id}/decision`; thân `ItemCommand {expectedStatus, version, note?}`, lỗi `STATUS_CONFLICT`. SSE `GET /realtime/stream`, envelope `epoch`, `seq`.

## Hợp đồng liên quan `qr-localhost-link`
`POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}`; `joinUrl` = `<joinBaseUrl>/join/<code>`.
