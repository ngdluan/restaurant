## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/kitchen/ (KitchenBoard, TicketCard, ItemRow, ItemMenu, DecisionDialog)
  - apps/web/src/lib/kitchen.ts
  - apps/web/src/routes/_staff.k1.tsx
  - apps/web/src/realtime/ (merge.ts đọc sâu; client.ts, use-realtime.ts chỉ xem chữ ký)
  - apps/server/src/ (api/routes.ts khối kitchen, api/pipeline.ts `authorize`, api/uploads.ts, realtime/index.ts, config.ts)
- **Skimmed only** (shallow, đọc đúng đoạn liên quan):
  - packages/contracts/src/schemas.ts, roles.ts (`X_ROLES`, `CHANNEL_ROLES`), events.ts
  - packages/core/src/kitchen-workflow/index.ts (`NEXT`, `BACK`, `board`, `toView`, kiểm tra role), packages/core/src/index.ts (`kitchenState`), packages/core/src/table-sessions/index.ts (`canSubscribe`)
  - packages/db/src/schema/shop-profile.ts, kitchen-workflow.ts, ordering.ts
  - packages/ui/src/components.tsx (`StatusBadge`), apps/web/src/lib/staff.ts, apps/web/src/routes/_staff.tsx (điều hướng theo role), apps/web/src/routes/_staff.m8.tsx (Shop) và `_staff.a1.tsx` (tên các màn Settings/admin)
  - Test: apps/web/test/k1.test.tsx (tiêu đề test), apps/server/test/kitchen-*.test.ts (số test)
- **Left out**: node_modules, build output (dist, .output), cache, spikes/, scripts/, .claude/ và aidlc/ (cài đặt AI-DLC)

### Packages Found
- apps/web — app — TypeScript/React — giao diện (bảng bếp ở components/kitchen)
- apps/server — app — TypeScript/Elysia — vỏ HTTP, SSE, uploads
- packages/contracts — lib — TypeScript — schema, vai trò, `X_ROLES`
- packages/core — lib — TypeScript — miền (kitchen-workflow, views)
- packages/db — lib — Drizzle/SQLite — schema
- packages/ui — lib — React — Badge, StatusBadge, Button, Card, Dialog

### Build System
- **Type**: Bun workspaces + Turborepo
- **Config Files**: package.json, turbo.json, tsconfig.base.json, biome.json, bunfig.toml
- **Build Dependencies**: apps/web, apps/server -> contracts; server -> core -> db

### APIs Discovered
- REST — apps/server/src/api/routes.ts — 9 route bếp: `GET /kitchen/board`, `POST /items/{id}/advance|revert|remake|cancel|cancel-requests`, `POST /cancel-requests/{id}/decision|withdraw`
- SSE — apps/server/src/realtime/index.ts — kênh `kitchen` (cho Kitchen, Manager, SuperAdmin)
- Static — apps/server/src/api/uploads.ts — `GET /uploads/:file` (công khai)

### Frameworks & Libraries
- React 19.3.1, TanStack Router/Start, @dnd-kit/core 6.3.1 (kéo thả cột), Tailwind 4.3.5 — web
- Elysia 1.4.32, drizzle-orm 0.45.4, TypeBox 0.34.52 — server

### Test Coverage
- **Test Directories**: apps/web/test (k1.test.tsx 11 test, merge.test.ts, realtime-merge.test.ts, c1-realtime.test.tsx, u5-merge.test.ts), apps/server/test (kitchen-routes 15, kitchen-cancel 5, kitchen-rate-limit 5, kitchen-sse 4)
- **Test Frameworks**: `bun test`; k1.test.tsx dùng `renderToStaticMarkup` (không có DOM thật)
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict
- **CI/CD**: không có; cổng cục bộ `bun run verify`
- **Documentation**: comment đầu file có mã BR/AC rõ; docs/RUNNING-AND-MANUAL-TESTING.md

### Technical Debt Signals
- Quyền ghi của bảng bếp lặp ở ba nơi, không có nguồn duy nhất: web `canOperateBoard` / `itemMenuFor` (apps/web/src/lib/kitchen.ts:55-95), `X_ROLES` (packages/contracts/src/roles.ts) và `NEXT`/`BACK` + kiểm tra role trong packages/core/src/kitchen-workflow/index.ts:48-58, 251-290.
- Sắp xếp/gom nhóm lặp ở hai nơi: server `board()` (kitchen-workflow/index.ts:593-646) và web `regroup()` (apps/web/src/realtime/merge.ts:111-136), cả hai sắp cột rồi `orderedAt`.
- `OrderItemView` không có `dishId` hay `imageUrl`, nên thẻ món chưa có nguồn ảnh (schemas.ts:123-149).
- Lệnh bếp là hardcode role; không có kho cấu hình quyền.

## Handoff Summary
- **Intent-relevant finding**: Bảng bếp gom món theo đơn (ticket): server `board()` và web `regroup()` đều xếp ticket theo cột rồi `orderedAt` tăng dần; web `ColumnView` (KitchenBoard.tsx:75-100) lọc `tickets` theo `t.column` rồi render `TicketCard` chứa `ItemRow`. Cột Served chỉ giữ ticket có lần Served mới nhất trong ngày giờ Việt Nam (`visibleTickets`, lib/kitchen.ts:197-206), sắp tăng dần, chưa newest-first. Quyền thao tác trên web chỉ là `canOperateBoard(role) === "Kitchen"` (lib/kitchen.ts:80-82); Manager và SuperAdmin xem chỉ-đọc. Server: `advance`/`revert`/`remake` mở cho Waiter và Kitchen ở `X_ROLES`, thêm kiểm tra theo bước trong `NEXT`/`BACK` (Waiter chỉ được Ready->Served và Served->Ready/Remake); `decision` chỉ Kitchen; `GET /kitchen/board` và kênh SSE `kitchen` chỉ SA, M, K (Waiter không đọc được bảng). Không có kho cài đặt quyền: bảng DB `shop_settings` chỉ là hồ sơ quán (tên, logo, màu); màn "Shop" (m8) và A1 là admin, không có màn Settings nào về role. Ảnh món chưa có trong `OrderItemView`; `Dish.imageUrl`/`imageSrcSet` đến từ menu-catalog (`dishImageUrl(imagePath)`) và phục vụ qua `GET /uploads/:file` (có biến thể `-w400/800/1200.webp`); bảng `order_item` có `dishId` nhưng `item_progress` chỉ giữ `dishName`.
- **Risks / follow-up**: (1) Mở quyền cho mọi role cần đổi đồng bộ: `X_ROLES`, `CHANNEL_ROLES.kitchen`, `NEXT`/`BACK` ở core, `canOperateBoard`, `itemMenuFor`, `NAV_BY_ROLE` và nhánh `Waiter` của `X_ROLES` cho `GET /kitchen/board`; các test `kitchen-routes`, `u5-ui`/`k1.test.tsx` ("Manager and SuperAdmin see ... no button") hiện khoá hành vi cũ. (2) Cần nơi lưu cài đặt quyền mới (chưa có) và truyền xuống server để áp quyền. (3) Cần thêm trường ảnh vào `OrderItemView`/`KitchenTicket` (hoặc tra menu) và migration nếu lưu `dishId` ở `item_progress`. (4) Bỏ gom theo bàn đụng `regroup()`, `ticketColumn`, `visibleTickets`, `newTicketLabels`, kéo thả cấp ticket ("All ->", `DragPayload.kind="ticket"`) và test u5-merge/merge. (5) "Cancel requested" hiện là khối riêng trong `ItemRow` (cùng Approve/Reject), cần đưa vào hàng ghi chú của thẻ mới.
