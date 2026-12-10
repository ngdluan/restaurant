# Component Inventory

## apps/server
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. Chứa `main.ts` (entry, bắt `ConfigError`, đăng ký SIGINT/SIGTERM), `server.ts` (`startServer`: mở DB, từ chối khi còn migration chờ, `ensureNameKeys`, nạp web, `Bun.serve`, timer purge idempotency mỗi giờ), `web.ts` (`loadWeb`), `config.ts` (`loadConfig`, `joinBaseUrl`), `bootstrap.ts` (`createServices`), `api/routes.ts`, `api/pipeline.ts`, `api/uploads.ts`, `realtime/index.ts`. Script: `start` = `bun run src/main.ts` (không `--env-file`).

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Vẽ QR bằng `qrcode` từ `joinUrl`. Phụ thuộc: contracts, ui (chưa có thư viện icon; `lucide-react` chưa được khai báo). Script: `dev` = `bun --bun vite dev` (proxy `/api` -> 127.0.0.1:3000), `build` = `bun --bun vite build` (ra `dist/client`, `dist/server/server.js`).

### Thành phần bảng bếp K1 (phân tích sâu trong intent `kitchen-card-icons`)
| Thành phần | Vai trò | Ghi chú cho intent |
|---|---|---|
| `KitchenScreen` (_staff.k1.tsx) | route, lấy dữ liệu bếp từ kênh `kitchen` | |
| `KitchenBoard` | trạng thái hành động (`itemActionReducer`), kéo thả, hợp nhất override, lọc cột | gọi `sendItemCommand` cho advance/revert/remake |
| `KitchenBoardView`/`ColumnView` | lưới cột New, Cooking, Ready, Served today, Rejected today | thứ tự trái sang phải = thứ tự trạng thái |
| `KitchenItemCard` | một món: lề kéo, ảnh + badge, tên, thời gian, ghi chú, nút | khu vực nút (`k1-actions-*`): hiện `Button` chữ theo thứ tự advance rồi `extras` (revert, remake); đích của intent |
| `TimeChips` (trong KitchenItemCard) | chip giờ HH:MM theo màu trạng thái | |
| `PhotoPlaceholder` (trong KitchenItemCard) | SVG khi món không có ảnh | mẫu SVG tự viết |
| `StatusIconBadge` | badge tròn icon + màu theo trạng thái; `statusChipClass` | icon là path SVG tự viết, không dùng thư viện |
| `ItemMenu` | menu `..` Back/Remake trên W1, dùng `itemMenuFor` | dùng chung nhãn với K1: đổi `itemMenuFor` ảnh hưởng W1 |
| `DecisionDialog` | hỏi lại trước Approve/Reject | |
| `lib/kitchen.ts` | luật thuần: `NEXT_COLUMN`, `ADVANCE_LABEL`, `BACK_LABEL`, `itemMenuFor`, `canOperateBoard`, `dropAccepted`, `boardItems`, `timeChips`, `itemCommandRequest`, `sendItemCommand` | nguồn nhãn nút chữ |
| `realtime/merge.ts` | `regroup`, `mergeItem`, `applyEvent`, `reduceKitchen` | |

## packages/contracts
Schema TypeBox, sự kiện, lỗi, vai trò (`ROLES`, `X_ROLES`, `CHANNEL_ROLES`), `BOARD_COLUMNS`, `OrderItemView`. Không phụ thuộc nội bộ.

## packages/core
Logic miền theo bounded context (table-sessions, checkout, ordering, kitchen-workflow, ...). Phụ thuộc: contracts, db.

## packages/db
Schema Drizzle SQLite và 6 migration (`drizzle/0000_noisy_epoch` .. `0005_chubby_reaper`), `openDatabase`, `pendingMigrations`, `database.migrate()`, `ensureNameKeys`, `findDuplicateNames`; `drizzle.config.ts` chỉ để `db:generate`. Không có script `build`/`migrate` riêng trong package.json của nó.

## packages/ui
Thành phần UI dùng chung và theme: `Button` (biến thể, `size: icon`), `Badge`, field.

## scripts
Công cụ vận hành: `demo.ts` (migrate, build nếu thiếu, cloudflared, server), `db-migrate.ts` (migrate có backup + `ensureNameKeys`), `lib/env.ts`, seed, reset-password, load-demo, scan-secrets.

## spikes
Bốn spike S1-S4, không thuộc runtime.
