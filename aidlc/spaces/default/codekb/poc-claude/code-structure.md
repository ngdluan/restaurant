# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts` (entry), `server.ts` (listen 127.0.0.1), `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, logger), `ai/` (deepseek, google), `realtime/` |
| apps/server/test | test | 43 mục, gồm `e2e/` (skeleton, admin, menu, shift, web) |
| apps/web/src | app | `routes/` (file-based: `_guest.*`, `_staff.*`, `join.$code.tsx`), `components/` (waiter, kitchen, checkout, assistant), `lib/`, `realtime/` |
| packages/contracts/src | lib | schemas, events, errors, roles, actor |
| packages/core/src | lib | bounded context: admin, ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog, ordering, recommendations, shared-cart, shop-profile, staff-access, table-sessions, uploads, demo-setup |
| packages/db | lib | `src/schema/*`, `drizzle/0000..0003` migrations |
| packages/ui | lib | components, field, theme.css |
| scripts | tooling | demo, db-migrate, seed, reset-password, load-demo, latency-report, scan-secrets, seed-large-menu |
| spikes | throwaway | s1..s4 |
| docs | doc | RUNNING-AND-MANUAL-TESTING.md, brief.md, design |

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, write})`; ghi chạy trong transaction.
- Cấu hình: bảng `CONFIG_VARS` + `loadConfig(env)` thuần; hàm `joinBaseUrl(config)` đặt cuối config.ts.
- Đặt tên TypeScript chuẩn; chú thích đầu file giải thích mục đích, kèm mã BR/AC.

## Bảng bếp (phân tích sâu lần này)
| Đường dẫn | Nội dung |
|---|---|
| apps/web/src/routes/_staff.k1.tsx | Route `/k1`; `useRealtime(["kitchen"])`, truyền `tickets`, `role` vào `KitchenBoard` |
| apps/web/src/components/kitchen/ | `KitchenBoard` (DndContext, bốn `ColumnView`, hành động, "All ->"), `TicketCard`, `ItemRow`, `ItemMenu`, `DecisionDialog` |
| apps/web/src/lib/kitchen.ts | Logic thuần: `NEXT_COLUMN`, `ADVANCE_LABEL`, `itemMenuFor`, `canOperateBoard`, `advanceAll`, `visibleTickets`, `vnDayStartMs`, reducer thông báo từng món |
| apps/web/src/realtime/ | `merge.ts` (`regroup`, `ticketColumn`, `mergeItem`, `applyEvent`), `client.ts`, `use-realtime.ts` |
| apps/server/src/api/routes.ts (khối kitchen, ~582-715) | 9 route bếp; `pipeline.ts` `authorize` kiểm `X_ROLES` |
| apps/server/src/realtime/index.ts | SSE: đăng ký kênh, `canSubscribe`, kiểm lại quyền định kỳ |

Test web dùng `renderToStaticMarkup` trên `KitchenBoardView` (apps/web/test/k1.test.tsx).
