# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test (43 mục, có e2e), apps/web/test, packages/*/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome (biome.json); type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify` (lint, typecheck, test, build, scan-secrets).
- CI/CD: không có (.github vắng); không có pipeline.
- Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md đầy đủ; comment đầu file rõ, gắn mã BR/AC.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt phân loại biến công khai.

## Phát hiện liên quan đến intent `kitchen-kanban-redesign`
1. Gom và sắp xếp: server `board()` (packages/core/src/kitchen-workflow/index.ts:593-646) gom theo `orderId`, đưa món vào ticket, sắp ticket theo cột rồi `orderedAt` tăng dần; món trong ticket sắp theo `orderItemId`. Web `regroup()` (apps/web/src/realtime/merge.ts:111-136) lặp đúng luật. `ColumnView` (KitchenBoard.tsx:75-100) lọc `t.column === column`. Cột Served: `visibleTickets` (lib/kitchen.ts:197-206) giữ ticket mà lần Served mới nhất thuộc hôm nay (VN); thứ tự là tăng dần, chưa newest-first. Danh sách phẳng theo món không tồn tại; `ticketColumn` đặt cột ticket theo trạng thái thấp nhất nên một ticket có thể chứa món ở nhiều trạng thái.
2. Thẻ: `TicketCard` (118 dòng) = tiêu đề (`ticketLabel` 24px, `placedByLabel`), nút `All -> X`, `<ul>` các `ItemRow`. `ItemRow` (157 dòng) = một hàng ngang: grip, khối `quantity × dishName` + `Note:`, cột badge (`StatusBadge` chữ + màu, TAKE AWAY, Remade), nút bước kế, `ItemMenu`; bên dưới là khối vàng "Cancel requested" kèm `By ... at HH:MM`, note, Approve/Reject (chỉ Kitchen), hoặc `lastDecision`; rồi thông báo tại chỗ. Không có ảnh, không có huy hiệu icon.
3. Trạng thái món: `New -> Cooking -> Ready -> Served`, thêm `Cancelled` (món huỷ rời bảng). Huỷ: `cancelRequested` + `cancelRequest{requestedByLabel, requestedAt, note}`; `lastCancelDecision` rejected/withdrawn; `cancelRevision` để sắp thứ tự khi hợp nhất. Quay về New hoặc phục vụ xong làm hết hạn yêu cầu huỷ.
4. Quyền (hardcode): web `canOperateBoard`/`canDecideCancel` = Kitchen; `itemMenuFor` Kitchen đủ, Waiter chỉ từ Served. Server `X_ROLES`: advance/revert/remake = W, K; decision = K; `GET /kitchen/board` và kênh SSE `kitchen` = SA, M, K; Waiter không nhận được bảng. Điều hướng `NAV_BY_ROLE` (lib/staff.ts) chỉ cho Kitchen, Manager, SuperAdmin vào K1. Banner "Read-only view. Only Kitchen staff can change item status." (KitchenBoard.tsx).
5. Settings: không có màn hay kho cấu hình quyền. Có `shop_settings` (hồ sơ quán) và màn m8 "Shop"; A1 quản tài khoản; `_staff.tsx` có `SETUP_NAV` (Menu, Ingredients, Table setup, Shop). Điều khiển quyền mới cần chỗ lưu (bảng/cột DB hoặc mở rộng shop profile) và API đọc/ghi.
6. Ảnh món: `Dish.imageUrl`/`imageSrcSet` ở menu; phục vụ `GET /uploads/:file`, công khai, biến thể `-w400|800|1200.webp`, có fallback về bản lớn nhất. `OrderItemView` không có trường ảnh; `item_progress` không có `dishId`.
7. Test hiện khoá hành vi: apps/web/test/k1.test.tsx (11 test, chỉ render tĩnh: bốn cột, nhãn ticket, Manager/SuperAdmin không nút/grip/menu, "Cancel requested", Approve/Reject, Served không có "All ->", kéo thả đánh sáng cột), merge.test.ts/realtime-merge.test.ts/u5-merge.test.ts (regroup), apps/server/test kitchen-routes (15), kitchen-cancel (5), kitchen-rate-limit (5), kitchen-sse (4).

## Nợ kỹ thuật
- Fallback localhost im lặng; không kiểm tra lúc khởi động (intent qr-localhost-link).
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Quyền bếp lặp ở ba nơi, không có nguồn duy nhất; sắp xếp lặp giữa server và web.
- Test khoá hành vi hiện tại (fallback localhost, bảng bếp chỉ Kitchen thao tác).
