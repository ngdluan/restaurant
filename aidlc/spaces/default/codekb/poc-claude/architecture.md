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

### Chế độ chạy hiện tại (dev / build / start / migrate)
| Lệnh | Thực chất chạy gì | Ghi chú |
|---|---|---|
| `bun run dev` (package.json:17) | `bun --env-file=.env run apps/server/src/main.ts` | Chỉ server. Không có `--hot`/`--watch` nên không hot reload; sửa mã server phải dừng và chạy lại. |
| `bun run build` (package.json:15) | `turbo run build` -> chỉ apps/web có script `build` (`bun --bun vite build`) | Ghi apps/web/dist/{client, server/server.js}. Không migrate DB. |
| `bun run db:migrate` (package.json:19) | scripts/db-migrate.ts | Thủ công; từ chối nếu server đang chạy (`serverIsRunning` gọi `/health`); `VACUUM INTO` backups/ khi có migration chờ; áp migration drizzle (packages/db/drizzle/0000..0005); luôn chạy `ensureNameKeys`. |
| `bun run demo` (package.json:18) | scripts/demo.ts | Kiểm `.env`, `migrateAndEnsureKeys`, build web nếu thiếu `dist/server/server.js`, bật cloudflared nếu có `TUNNEL_NAME`, spawn `bun run apps/server/src/main.ts`, kiểm `/health` mỗi 30 giây. |
| `bun run start` | Không tồn tại ở gốc | Chỉ `apps/server` có `start` = `bun run src/main.ts` (cwd là apps/server, không truyền `--env-file`, nên `.env` gốc không được nạp tự động). |
| `bun --bun vite dev` (apps/web `dev`) | Vite dev server riêng, proxy `/api` -> 127.0.0.1:3000 (apps/web/vite.config.ts) | Không nằm trong script gốc. Cổng khác 3000 nên ghi (POST...) cần Origin nằm trong `ALLOWED_ORIGINS` (apps/server/src/api/app.ts `originAllowed`). |

Vì sao không hot reload: (1) lệnh `dev` không có cờ watch; (2) server `import` web build (`dist/server/server.js`) đúng một lần lúc khởi động (apps/server/src/web.ts `loadWeb`), và `webDist` mặc định là `apps/web/dist` (server.ts), nên sửa web không có hiệu lực cho tới khi `bun run build` và khởi động lại; (3) Vite dev chỉ chạy khi gọi riêng trong apps/web.

Nơi áp migration hôm nay: chỉ `scripts/db-migrate.ts` (gọi tay hoặc qua `demo`). `startServer` (server.ts) chỉ kiểm `pendingMigrations`, nếu còn thì đóng DB và ném lỗi "run: bun run db:migrate"; sau đó chạy `ensureNameKeys` (có thể dừng vì tên trùng). `build` không đụng DB.

DB và dữ liệu: SQLite tại `DATABASE_PATH` (mặc định `data/app.db`, kèm `-wal`/`-shm`), phân giải theo gốc repo (server.ts `ROOT`, scripts/lib/env.ts `databasePath`); ảnh tại `UPLOADS_DIR` (`data/uploads`); backup `backups/app-<time>-before-<migration>.db`, giữ 10 bản.

Cách server phục vụ web: Elysia gắn `app.all("*")` cuối cùng (api/app.ts): GET/HEAD -> `web.fetch`; `loadWeb` trả file tĩnh trong `dist/client` (cache immutable cho `/assets/`), còn lại gọi `dist/server/server.js` (SSR). Nếu chưa build, `loadWeb` trả null và mọi đường dẫn web trả 404 envelope. `/api/*` không rơi vào web.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`) -> route -> `core.*` trong transaction (kiểm role lần hai) -> SQLite -> sự kiện phát qua SSE (`/realtime/stream`) tới web.

Bảng bếp: snapshot `kitchenState` = `kitchen.board()` trả danh sách ticket theo đơn (`orderId`); client giữ trong `RealtimeModel.channels.kitchen`; mỗi sự kiện đi qua `reduceKitchen` -> `regroup`, tính lại cột ticket = trạng thái thấp nhất của món chưa huỷ (`ticketColumn`, BR6.3), bỏ món huỷ, sắp theo cột rồi `orderedAt` tăng dần. `KitchenBoard` còn trộn `overrides` (item từ lỗi 409) bằng cùng `regroup`, rồi `visibleTickets` giữ cột Served của hôm nay (giờ Việt Nam, UTC+7). Hợp nhất món theo luật `isNewerItem` (version, rồi `cancelRevision`).

Cập nhật (intent `kitchen-card-icons`, đã quét lại phần web bếp): `KitchenBoard` hiện hiển thị danh sách món phẳng theo cột (`boardItems` trong lib/kitchen.ts) với năm cột New, Cooking, Ready, Served today và Rejected today (chỉ đọc); đơn vị hiển thị là thẻ món `KitchenItemCard`, không còn `TicketCard`/`ItemRow`. Kéo thả `@dnd-kit/core` chỉ chấp nhận thả vào cột kế tiếp (`dropAccepted`, `NEXT_COLUMN`); các nút trên thẻ là phương án thay thế bàn phím. Các mô tả ticket ở trên về `regroup` là phía realtime và có thể đã lệch với giao diện hiện tại.

### Key Design Decisions
- Một cổng cho API + web (spike S1). Server chỉ nghe loopback, truy cập ngoài bắt buộc qua tunnel.
- Cấu hình đọc một lần từ môi trường trong config.ts (`loadConfig`, `.env` nạp bởi Bun/`--env-file`); khoá API đọc riêng, không nằm trong AppConfig.
- Server từ chối khởi động khi còn migration chờ; migration là bước vận hành riêng có backup (NFR14.2).
- Liên kết QR do server dựng (`joinBaseUrl`), web chỉ vẽ QR từ `joinUrl` trả về.
- Idempotency-Key cho ghi; replay sinh mã QR mới.
- Bảng bếp: ticket là đơn vị hiển thị và kéo thả; quyền định nghĩa ở ba nơi (web, `X_ROLES`/`CHANNEL_ROLES`, `NEXT`/`BACK` ở core); `shop_settings` chỉ là hồ sơ quán.

### Improvement Opportunities
- Thiếu chế độ dev có hot reload và thiếu `start` ở gốc; build chưa gắn migrate (intent `dev-prod-modes`).
- Hot reload server cần lưu ý `main.ts`: `setInterval` purge, `process.on` handler, `Bun.serve` một lần; khởi động lại làm SSE client nối lại.
- `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (kiểm tra cục bộ bằng `bun run verify`).

## Interaction Diagrams
Khởi động hiện tại (`bun run demo`, đường đầy đủ duy nhất có migrate):
```mermaid
sequenceDiagram
  participant U as Nguoi lam
  participant D as scripts/demo.ts
  participant M as scripts/db-migrate.ts
  participant DB as SQLite data/app.db
  participant V as vite build (apps/web)
  participant S as apps/server main.ts
  U->>D: bun run demo
  D->>M: migrateAndEnsureKeys()
  M->>DB: pendingMigrations, VACUUM INTO backups/, migrate, ensureNameKeys
  D->>V: bun --bun run build (chi khi thieu dist)
  D->>S: spawn bun run apps/server/src/main.ts
  S->>DB: pendingMigrations (loi neu con cho)
  S->>S: loadWeb(apps/web/dist) mot lan, Bun.serve 127.0.0.1
  D->>S: GET /health moi 30 giay
```
Text fallback: demo.ts gọi migrate (có backup), build web nếu thiếu dist, spawn server; server kiểm lại migration chờ rồi nạp web build một lần và nghe cổng; demo kiểm `/health` định kỳ. `bun run dev` bỏ qua mọi bước trước và chỉ spawn server.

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
