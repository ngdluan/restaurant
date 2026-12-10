# API Documentation

REST dưới tiền tố `/api` (Elysia), khoảng 59 route; schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS` (`originAllowed`, apps/server/src/api/app.ts: có Origin thì phải nằm trong danh sách; không có thì chỉ qua khi `Sec-Fetch-Site: same-origin`).

## Bề mặt phục vụ web (liên quan intent `dev-prod-modes`)
- `GET /health` (cũng `/api/health`): `scripts/lib/env.ts` `serverIsRunning` và `demo.ts` dùng để biết server còn chạy; `db:migrate` từ chối khi nó trả lời.
- Thứ tự khớp trong `createApi`: route `/api/*` -> `app.all("/api/*")` trả 404 envelope -> `GET /uploads/:file` -> `app.all("*")`: GET/HEAD chuyển cho `web.fetch` (SSR + file tĩnh từ `apps/web/dist`), phương thức khác hoặc chưa có build trả 404 envelope.
- Cổng 3000 mặc định (`PORT`), hostname 127.0.0.1, `idleTimeout` 60 s, `maxRequestBodySize` = `HARD_BODY_CAP`.
- Vite dev (apps/web) chuyển `/api` sang http://127.0.0.1:3000; SSE và uploads không có proxy riêng trong vite.config.ts ngoài `/api`.

## Nhóm route (apps/server/src/api)
- Công khai: `GET /health`, `GET /shop`, `POST /auth/login`, `POST /join/{code}` (khách vào phiên), `GET /join/{code}`.
- Auth: `POST /auth/logout`, `GET /auth/me`.
- Admin: `/admin/accounts`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`, `/admin/categories`, `/admin/dishes` (+ `/image`, `/ai-fill`), `/admin/ingredients`.
- Phiên và giỏ: `GET /tables`, `GET|POST /sessions`, `POST /sessions/{sessionId}/join-codes`, `/sessions/{sessionId}/cart`, `.../cart/lines[/{cartLineId}]`, `.../orders`, `.../history`, `.../checkout-preview`, `.../checkout`.
- Khác: `GET /menu`, `/dishes/{dishId}/availability`, `/recommendations/most-ordered`, `/sessions/{sessionId}/recommendations/together`, `/sessions/{sessionId}/assistant`, `GET /realtime/snapshot`, `GET /realtime/stream` (SSE), `GET /uploads/:file`.

## Route bếp và quyền (routes.ts ~582-715; quyền ở packages/contracts/src/roles.ts `X_ROLES`)
| Route | Role theo `X_ROLES` | Kiểm tra thêm ở core (kitchen-workflow/index.ts) |
|---|---|---|
| `GET /kitchen/board` | SA, M, K | không |
| `POST /items/{id}/advance` | W, K | `NEXT`: New->Cooking, Cooking->Ready chỉ Kitchen; Ready->Served Kitchen và Waiter |
| `POST /items/{id}/revert` | W, K | `BACK`: Served->Ready Kitchen/Waiter; Ready->Cooking, Cooking->New chỉ Kitchen; Waiter chỉ với `expectedStatus=Served` |
| `POST /items/{id}/remake` | W, K | chỉ Kitchen/Waiter (Waiter từ Served) |
| `POST /cancel-requests/{id}/decision` | K | chỉ Kitchen |
| `POST /items/{id}/cancel-requests`, `/cancel`, `POST /cancel-requests/{id}/withdraw` | SA, M, W, G | Waiter/Manager/SuperAdmin hoặc khách của phiên |
Thân lệnh: `ItemCommand {expectedStatus, version, note?}` (khoá lạc quan theo `version`); lỗi `STATUS_CONFLICT` kèm `details.item`. Quyền được kiểm hai lần: `authorize` rồi core.

## SSE bếp
`GET /realtime/stream` kênh `kitchen`: `CHANNEL_ROLES.kitchen = [Kitchen, Manager, SuperAdmin]`. Sự kiện: `order.placed`, `item.changed`, `cancel.requested`, `cancel.decided`; mỗi envelope có `epoch`, `seq`; client bỏ trùng, tải lại snapshot khi lệch epoch hoặc hụt seq (realtime/merge.ts `applyEvent`). Khi server khởi động lại (hot reload), `epoch` mới buộc client tải lại snapshot.

## Hợp đồng dữ liệu bảng bếp (schemas.ts:123-180)
`KitchenTicket {orderId, sessionId, ticketLabel, placedByLabel, orderedAt, column, items[]}`; `OrderItemView` không có `dishId` hay `imageUrl`. Ảnh món: `Dish.imageUrl`, `imageSrcSet` phục vụ bởi `GET /uploads/:file` (công khai, cache immutable, biến thể `-w400|800|1200.webp`).

## Hợp đồng liên quan intent `qr-localhost-link` (đã phân tích trước)
- `POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}`. `joinUrl` = `<joinBaseUrl>/join/<code>`. Replay Idempotency-Key trả `joinUrl` mới.
