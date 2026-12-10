# API Documentation

REST dưới tiền tố `/api` (Elysia), khoảng 59 route; schema trong packages/contracts/src/schemas.ts. SSE cho thời gian thực. Ghi yêu cầu header Origin nằm trong `ALLOWED_ORIGINS`.

## Nhóm route (apps/server/src/api)
- Công khai: `GET /health`, `GET /shop`, `POST /auth/login`, `POST /join/{code}` (khách vào phiên), `GET /join/{code}`.
- Auth: `POST /auth/logout`, `GET /auth/me`.
- Admin: `/admin/accounts`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`, `/admin/categories`, `/admin/dishes` (+ `/image`, `/ai-fill`), `/admin/ingredients`.
- Phiên và giỏ: `GET /tables`, `GET|POST /sessions`, `POST /sessions/{sessionId}/join-codes`, `/sessions/{sessionId}/cart`, `.../cart/lines[/{cartLineId}]`, `.../orders`, `.../history`, `.../checkout-preview`, `.../checkout`.
- Bếp: xem mục dưới.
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
Thân lệnh: `ItemCommand {expectedStatus, version, note?}` (khoá lạc quan theo `version`); lỗi `STATUS_CONFLICT` kèm `details.item`. Nhóm lệnh đổi trạng thái có hạn mức riêng `item-status:<actorId>` (pipeline.ts `enforceRateLimit`). Quyền được kiểm hai lần: `authorize` (x-roles, pipeline.ts:158) rồi core.

## SSE bếp
`GET /realtime/stream` kênh `kitchen`: `canSubscribe` -> `CHANNEL_ROLES.kitchen = [Kitchen, Manager, SuperAdmin]` (Waiter không đăng ký được). Sự kiện: `order.placed`, `item.changed`, `cancel.requested`, `cancel.decided`; mỗi envelope có `epoch`, `seq`; client bỏ trùng, tải lại snapshot khi lệch epoch hoặc hụt seq (realtime/merge.ts `applyEvent`).

## Hợp đồng dữ liệu bảng bếp (schemas.ts:123-180)
`KitchenTicket {orderId, sessionId, ticketLabel, placedByLabel, orderedAt, column, items[]}`; `OrderItemView` có `dishName, quantity, note, status, version, cancelRequested, cancelRequest?, lastCancelDecision?, cancelRevision?, takeAway, remakeCount, ticketLabel, orderedAt, statusChangedAt`. Không có `dishId` hay `imageUrl`. Ảnh món: `Dish.imageUrl`, `imageSrcSet` (menu) phục vụ bởi `GET /uploads/:file` (công khai, cache immutable, có biến thể `-w400|800|1200.webp`, apps/server/src/api/uploads.ts).

## Hợp đồng liên quan intent `qr-localhost-link` (đã phân tích trước)
- `POST /sessions` trả 201 `{session, joinUrl, expiresAt}`; `POST /sessions/{sessionId}/join-codes` trả 201 `{joinUrl, expiresAt}` (`JoinCodeResultSchema`, schemas.ts:342). `joinUrl` = `<joinBaseUrl>/join/<code>`. Replay Idempotency-Key trả `joinUrl` mới (`replayWithNewCode`).
