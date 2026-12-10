## Architecture Analysis

### System Overview
Monorepo Bun workspaces. Một tiến trình Bun/Elysia phục vụ API `/api`, SSE, ảnh upload và cả web build (TanStack Start) trên cùng một cổng (mặc định 3000, chỉ bind 127.0.0.1). SQLite (Drizzle) lưu dữ liệu. Ra Internet qua Cloudflare tunnel do `scripts/demo.ts` khởi động.

### Architectural Style
Modular monolith: `apps/server` (vỏ HTTP) gọi `packages/core` (logic miền theo bounded context) trên `packages/db` (schema/migration), chung `packages/contracts` (schema TypeBox) với `apps/web`. Bằng chứng: apps/server/src/api/services.ts, packages/core/src/*/index.ts.

### Component Relationships
```mermaid
flowchart LR
  Phone[Dien thoai khach] -->|HTTPS| Tunnel[Cloudflare tunnel]
  Staff[Trinh duyet nhan vien] --> Server
  Tunnel -->|http 127.0.0.1:PORT| Server[apps/server Elysia]
  Server --> Core[packages/core]
  Core --> DB[(SQLite via packages/db)]
  Server --> Web[apps/web build SSR + static]
  Server --> AI[DeepSeek / Google AI]
  Web --> Contracts[packages/contracts]
  Server --> Contracts
  Env[.env / PUBLIC_BASE_URL] --> Config[apps/server/src/config.ts]
  Config --> Server
```
Text fallback: khách và nhân viên -> (tunnel) -> apps/server -> core -> SQLite; server phục vụ web build và gọi AI; config.ts đọc `.env`.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`) -> route -> `core.*` trong transaction (kiểm role lần hai) -> SQLite -> sự kiện phát qua SSE (`/realtime/stream`) tới web.

Bảng bếp: snapshot `kitchenState` = `kitchen.board()` trả danh sách ticket theo đơn (`orderId`); client giữ trong `RealtimeModel.channels.kitchen`; mỗi sự kiện đi qua `reduceKitchen` -> `regroup`, tính lại cột ticket = trạng thái thấp nhất của món chưa huỷ (`ticketColumn`, BR6.3), bỏ món huỷ, sắp theo cột rồi `orderedAt` tăng dần. `KitchenBoard` còn trộn `overrides` (item từ lỗi 409) bằng cùng `regroup`, rồi `visibleTickets` giữ cột Served của hôm nay (giờ Việt Nam, UTC+7). Hợp nhất món theo luật `isNewerItem` (version, rồi `cancelRevision`).

### Key Design Decisions
- Một cổng cho API + web (spike S1). Server chỉ nghe loopback, truy cập ngoài bắt buộc qua tunnel.
- Cấu hình đọc một lần từ môi trường trong config.ts; khoá API đọc riêng, không nằm trong AppConfig.
- Liên kết QR do server dựng (`joinBaseUrl`), web chỉ vẽ QR từ `joinUrl` trả về.
- Idempotency-Key cho ghi; replay sinh mã QR mới.
- Bảng bếp: ticket là đơn vị hiển thị và đơn vị kéo thả ("All ->", `DragPayload.kind`); món là đơn vị thao tác; quyền ghi định nghĩa ở ba nơi (web `canOperateBoard`/`itemMenuFor`, `X_ROLES`/`CHANNEL_ROLES`, `NEXT`/`BACK` ở core) và không đọc từ cấu hình lúc chạy; không có kho cài đặt quyền (`shop_settings` chỉ là hồ sơ quán).
- Thẻ món chưa có ảnh: `OrderItemView` không mang `dishId`/`imageUrl`; bảng `item_progress` chỉ giữ `dishName`; `order_item` có `dishId`.

### Improvement Opportunities
- `joinBaseUrl` rơi về localhost âm thầm; không cảnh báo khi `PUBLIC_BASE_URL` trống.
- Chưa có CI; kiểm tra chạy cục bộ (`bun run verify`).
- Gom nhóm và sắp xếp lặp giữa server `board()` và web `regroup()`; quyền lặp ở ba nơi.

## Interaction Diagrams
Mở phiên và sinh QR:
```mermaid
sequenceDiagram
  participant W as Waiter UI (web)
  participant S as routes.ts
  participant C as config.ts
  participant T as core.tableSessions
  W->>S: POST /api/sessions {tableId}
  S->>T: openSession(tx, actor, tableId)
  T-->>S: session + joinCode.code
  S->>C: joinBaseUrl(config)
  C-->>S: PUBLIC_BASE_URL hoac http://localhost:PORT
  S-->>W: 201 {session, joinUrl, expiresAt}
  W->>W: QRCode.toDataURL(joinUrl)
```
Text fallback: waiter gọi POST /sessions; server mở phiên, ghép `joinBaseUrl(config)` + `/join/<code>`, trả `joinUrl`; web vẽ QR từ chuỗi đó.

Bếp đổi trạng thái món và cập nhật bảng:
```mermaid
sequenceDiagram
  participant K as KitchenBoard (web)
  participant P as pipeline.ts authorize
  participant R as routes.ts
  participant C as core.kitchen
  participant H as SSE hub (realtime)
  participant M as merge.ts reduceKitchen
  K->>P: POST /items/{id}/advance {expectedStatus, version}
  P->>P: X_ROLES cho W, K
  P->>R: write(tx)
  R->>C: advance(tx, actor, id, cmd)
  C->>C: NEXT[status].roles co actor.role?
  C-->>R: OrderItemView moi (version+1)
  R-->>K: 200 item
  C-->>H: event item.changed (kenh kitchen, seq)
  H-->>M: envelope tren SSE
  M->>M: regroup(tickets, [item]) -> cot, sap xep
  M-->>K: tickets moi
```
Text fallback: web gọi advance kèm `expectedStatus` và `version`; server kiểm `X_ROLES` rồi vai trò theo bước (`NEXT`), ghi trong transaction, phát `item.changed` trên kênh `kitchen`; client bỏ trùng theo `seq`, `regroup` cập nhật ticket. Khi lệch `version`, server trả 409 `STATUS_CONFLICT` kèm `details.item`, web hợp nhất qua `regroup`.
