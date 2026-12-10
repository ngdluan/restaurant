# Component Inventory

## apps/server
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. Chứa `config.ts` (`loadConfig`, `joinBaseUrl`), `api/routes.ts` (route, `joinUrl`, khối bếp), `api/pipeline.ts` (auth, `authorize`, rate limit), `api/uploads.ts` (`serveUpload`), `realtime/index.ts` (hub SSE, kiểm lại quyền).

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Vẽ QR bằng `qrcode` từ `joinUrl`. Phụ thuộc: contracts, ui.

### Thành phần bảng bếp K1 (phân tích sâu)
| Thành phần | Vai trò | Ghi chú cho intent |
|---|---|---|
| `KitchenScreen` (_staff.k1.tsx) | route, lấy `board.tickets` từ kênh `kitchen` | |
| `KitchenBoard` | trạng thái hành động, "All ->", kéo thả, hợp nhất override qua `regroup`, lọc `visibleTickets` | chứa logic cần giữ khi bỏ gom |
| `KitchenBoardView`/`ColumnView` | lưới 4 cột `grid-cols-1 md:2 xl:4`, mỗi cột lọc `t.column` | cột Served tiêu đề "Served today" |
| `TicketCard` | một đơn: lưới kéo ⠿, `ticketLabel`, `placedByLabel`, nút `All -> X`, danh sách `ItemRow` | nơi gom theo bàn/đơn |
| `ItemRow` | một món: `quantity × dishName`, `Note:`, `StatusBadge`, TAKE AWAY, `Remade ×N`, nút bước kế, `ItemMenu`, khối "Cancel requested" + Approve/Reject, thông báo tại chỗ | không có ảnh; bố cục một hàng ngang |
| `ItemMenu` | menu `..` Back/Remake theo `itemMenuFor` | |
| `DecisionDialog` | hỏi lại trước Approve/Reject | |
| `lib/kitchen.ts` | luật thuần: quyền (`canOperateBoard`, `canDecideCancel`, `itemMenuFor`), `advanceAll`, `visibleTickets`, `actionError` | |
| `realtime/merge.ts` | `regroup`, `ticketColumn`, `mergeItem`, `applyEvent`, `reduceKitchen` | gom theo `orderId`, sắp theo cột rồi `orderedAt` |

## packages/contracts
Schema TypeBox, sự kiện, lỗi, vai trò (`ROLES`, `X_ROLES`, `CHANNEL_ROLES`). Không phụ thuộc nội bộ.

## packages/core
Logic miền theo bounded context (table-sessions, checkout, ordering, kitchen-workflow gồm `NEXT`/`BACK`/`board`/`toView`, ...). Phụ thuộc: contracts, db.

## packages/db
Schema Drizzle SQLite và 4 migration; `shop_settings` là hồ sơ quán một dòng (tên, logo, màu), không phải kho cấu hình quyền.

## packages/ui
Thành phần UI dùng chung (Badge, StatusBadge chỉ có chữ + màu, Button, Card, Dialog, Banner) và theme.

## scripts
Công cụ vận hành: `demo.ts` (migrate, build, cloudflared, server), seed, migrate, load-demo, scan-secrets.

## spikes
Bốn spike S1-S4, không thuộc runtime.
