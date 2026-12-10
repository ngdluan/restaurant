# Code Summary — Kitchen Kanban redesign

## Bản chỉnh sửa sau khi người làm dùng thử (2026-12-10)

Yêu cầu bổ sung FR5–FR7 (xem `requirements.md`); các bước thêm so với kế hoạch gốc, theo thứ tự test-after:
- **Lỗi nút không phản ứng (FR5.1).** Nguyên nhân gốc trong `KitchenBoard.tsx`, hàm `run()`: `onDone?.(await call())` — optional call bỏ qua việc tính đối số khi `onDone` là `undefined`, nên `call()` không bao giờ chạy và không request nào được gửi. Advance, Remake, Approve/Reject và thả kéo đều hỏng; chỉ Revert (có truyền `onDone`) chạy được, khớp với việc chỉ nút trong menu `..` hoạt động. Sửa: `runCommand`, `sendItemCommand`, `sendDecision` trong `lib/kitchen.ts`; có test hồi quy (cả test quét mã cấm `?.(await ...)`).
- **Nút trực tiếp (FR5.2, FR5.3).** Card hiển thị đủ nút theo trạng thái (bước tiếp, quay lui, Remake); bỏ menu `..` khỏi card (`ItemMenu.tsx` giữ lại vì W1 dùng). Có yêu cầu huỷ: tắt kéo thả, chỉ hiện Approve/Reject.
- **Cột "Rejected today" (FR6).** `KitchenWorkflow.cancelledToday(db)`; `kitchenState`/`KitchenBoardSchema` thêm `cancelledToday?`; web thêm `KitchenColumn = BoardColumn | "Rejected"`, cột cuối chỉ đọc, nút bật/tắt `k1-toggle-rejected` lưu trong localStorage (`kitchen.rejectedColumn.visible`).
- **Giờ trên card (FR7).** Bảng `item_progress` thêm `cooking_started_at`, `ready_at` (migration `0005_chubby_reaper.sql`); `OrderItemView` thêm `cookingStartedAt`, `readyAt`; chip HH:MM theo màu trạng thái, không chữ.
- Test mới: `kitchen-commands`, `kitchen-rejected-merge` (web), `kitchen-stamps`, `kitchen-cancelled-today` (core), `kitchen-board-rejected` (server), `migration-0005` (db).
- Điểm lệch: `cookingStartedAt`/`readyAt`/`cancelledToday` là Optional trong schema; lùi Served→Ready giữ nguyên `ready_at`; giờ của yêu cầu huỷ nay hiển thị theo giờ Việt Nam; cột Rejected lấy từ trường `cancelledToday` riêng chứ không nhét vào tickets.

## Files created
- DB: `packages/db/drizzle/0004_friendly_vermin.sql` (+ snapshot/journal); bảng `kitchenBoardAccess` thêm vào `packages/db/src/schema/kitchen-workflow.ts`.
- Web: `components/kitchen/KitchenItemCard.tsx`, `components/kitchen/StatusIconBadge.tsx`, `components/kitchen-access-view.tsx`, `routes/_staff.m9.tsx`, `lib/kitchen-access.ts`.
- Test mới: `packages/db/test/migration-0004.test.ts`, `packages/core/test/kitchen-access.test.ts`, `apps/server/test/kitchen-access.test.ts`, `apps/web/test/kitchen-flat.test.ts`, `apps/web/test/kitchen-card.test.tsx`, `apps/web/test/kitchen-access-view.test.tsx`.

## Files modified
- Contracts: `schemas.ts` (`OrderItemView.imageUrl`, `BoardAccessSchema`, `KitchenAccessSelfSchema`), `events.ts` (`kitchen.access_changed`), `roles.ts`.
- Core: `kitchen-workflow/index.ts`, `ordering/index.ts`, `menu-catalog/index.ts`, `menu-catalog/dish-image-urls.ts`.
- Server: `apps/server/src/api/routes.ts` (3 route mới: `GET /kitchen/access`, `GET/PUT /admin/kitchen-access`).
- Web: `lib/kitchen.ts`, `lib/admin.ts`, `lib/staff.ts`, `realtime/merge.ts`, `realtime/client.ts`, `KitchenBoard.tsx`, `ItemMenu.tsx`, `waiter/SessionDetail.tsx`, `waiter/ServiceScreen.tsx`, `routes/_staff.k1.tsx`, `routes/_staff.tsx`, `routeTree.gen.ts` (sinh lại).
- Docs: `docs/RUNNING-AND-MANUAL-TESTING.md`.
- Xoá: `TicketCard.tsx`, `ItemRow.tsx`.

## Key decisions
- Quyền thao tác bảng bếp theo `kitchen_board_access`; hàng thiếu = cho phép. `advance`, `revert`, `remake`, `decideCancel` chỉ yêu cầu nhân viên có `allowed`; bảng chuyển trạng thái giữ nguyên. Đổi quyền chỉ SuperAdmin/Manager, phát `kitchen.access_changed`.
- Danh sách phẳng do web dựng bằng `boardItems()`: New/Cooking/Ready cũ lên trên, Served hôm nay mới lên trên. Server `board()` giữ nguyên.
- `imageUrl` do server trả (bản `-w400` nếu có), client không tự ghép.

## Test summary
- Scoped đầy đủ (16 file): 146 pass, 0 fail. DB + core access: 52 pass. `bun run lint` sạch, `bun run typecheck` 6/6.
- `bun run test` toàn bộ: 1017 pass, 1 fail — `packages/core/test/smoke.test.ts` (kỳ vọng `SEED_STAFF_PASSWORD` là `test-only-password` nhưng nhận giá trị từ `.env` của người làm). Không do công việc này; không sửa `.env`.
- Test cũ khoá hành vi cũ đã cập nhật: core (kitchen-workflow, kitchen-revert-remake, kitchen-decide), server (kitchen-routes, kitchen-sse, kitchen-rate-limit, realtime, realtime-revoke), contracts (u5, contracts, u4), db (migration-0002/0003, table-keys), scripts db-migrate, web (k1, u5-merge, w1 và fixture `imageUrl`).

## Tests written but not executed
- `bun run db:migrate` trên DB dev: không chạy (cần sao lưu SQLite trước); migration được kiểm qua `migration-0004.test.ts` và `db-migrate.test.ts`.
- Không có test trình duyệt thật cho kéo thả và hiển thị card (chỉ render tĩnh).

## Deviations from the plan
1. Bảng nằm trong `schema/kitchen-workflow.ts` thay vì file riêng (quy tắc import của biome).
2. Migration tên `0004_friendly_vermin.sql` do drizzle đặt.
3. Ordering lấy ảnh qua `menu.getDishThumbs` thay vì join bảng dish (lint chặn import chéo khối).
4. Thêm `lib/kitchen-access.ts` (hook), `ServiceScreen` (W1) dùng quyền server cho menu Back/Remake; `ItemMenu` nhận `canOperate`.
5. Cờ `model.access` chỉ cập nhật từ kênh `kitchen`; W1 làm mới theo `model.loads` và mỗi 30 giây.
6. `visibleTickets`, `newTicketLabels` thay bằng `boardItems`, `newItems`.
7. `cancel-requests.test.ts`, `a1.test.tsx`, `m8.test.tsx` không cần sửa.
8. `.env`, `.env.example` không đổi.
