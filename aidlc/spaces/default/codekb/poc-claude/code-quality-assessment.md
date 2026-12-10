# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test (43 mục, có e2e), apps/web/test, packages/*/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome (biome.json); type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify` (lint, typecheck, test, build, scan-secrets).
- CI/CD: không có (.github, Dockerfile, Procfile vắng).
- Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md (mục chạy `demo`, `dev`, cập nhật: dừng server, pull, install, sao lưu, `db:migrate`, `build`, `demo`); comment đầu file rõ, gắn mã BR/AC.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt phân loại biến công khai.

## Phát hiện liên quan đến intent `dev-prod-modes`
1. `dev` không phải chế độ phát triển: package.json:17 không có `--hot`/`--watch`; web đến từ `apps/web/dist` đã build, nạp một lần (apps/server/src/web.ts). Sửa web không có tác dụng nếu không `bun run build` và khởi động lại.
2. Vite dev tồn tại ở apps/web (`dev`) nhưng không nối với gốc; cổng khác và Origin lạ bị chặn ở ghi (apps/server/src/api/app.ts `originAllowed`) nếu `ALLOWED_ORIGINS` không có nó (mặc định chỉ `http://localhost:3000`).
3. Migration chỉ chạy ở scripts/db-migrate.ts (tay hoặc `demo`); `build` không migrate; server chỉ kiểm và từ chối (server.ts). `db:migrate` từ chối khi server đang chạy (dò `/health`), nên migrate-on-build phải chạy khi server dừng.
4. Không có `start` ở gốc; `apps/server` `start` không nạp `.env` gốc (cwd apps/server). Nguy cơ chạy sai cấu hình.
5. Khởi động lại nóng: `main.ts` đăng ký `process.on` và `startServer` tạo `setInterval`/`Bun.serve` một lần; `epoch` realtime mới làm client tải lại snapshot (xem api-documentation.md).
6. Test hiện có khoá `startServer` (apps/server/test/e2e/web.test.ts, u7/u8-config.test.ts, config.test.ts): thay đổi hành vi khởi động hoặc `loadConfig` phải giữ chúng xanh.
7. Mặc định DB: `data/app.db` (đang có `-wal`, `-shm`) và `backups/` đã tồn tại với hai bản sao; `data/`, `backups/`, `logs/` đều git-ignored (.gitignore:34-36).

## Phát hiện từ intent `kitchen-kanban-redesign` (đã phân tích trước)
1. Gom và sắp xếp: server `board()` (packages/core/src/kitchen-workflow/index.ts:593-646) gom theo `orderId`; web `regroup()` (apps/web/src/realtime/merge.ts:111-136) lặp đúng luật; `visibleTickets` (lib/kitchen.ts) giữ ticket Served hôm nay (VN), thứ tự tăng dần.
2. Thẻ `TicketCard`/`ItemRow`: một hàng ngang, không ảnh.
3. Trạng thái món: `New -> Cooking -> Ready -> Served`, `Cancelled`; huỷ qua `cancelRequested`, `cancelRevision`.
4. Quyền hardcode ở ba nơi: web `canOperateBoard`/`itemMenuFor`, server `X_ROLES`/`CHANNEL_ROLES`, core `NEXT`/`BACK`.
5. Không có kho cấu hình quyền (`shop_settings` là hồ sơ quán).
6. Ảnh món: `Dish.imageUrl`/`imageSrcSet`; `OrderItemView` không có trường ảnh.
7. Test khoá hành vi: apps/web/test/k1.test.tsx, merge tests, apps/server/test kitchen-*.

## Phát hiện từ intent `kitchen-card-icons`
1. Nút trên thẻ món K1 (KitchenItemCard.tsx khối `k1-actions-*`) là `Button` chữ; thứ tự hiện tại: bước kế (`ADVANCE_LABEL`: "-> cooking", "-> Ready", "-> Served") rồi `extras` (`itemMenuFor`: "Cooking <-"/"Ready <-"/"New <-", rồi "Remake"). Cột đi trái sang phải nên Back nên ở trái, bước kế ở phải.
2. Nhãn chữ nằm trong lib/kitchen.ts (`ADVANCE_LABEL`, `BACK_LABEL`, `itemMenuFor`) và `itemMenuFor` còn dùng cho `ItemMenu` trên W1; test khoá nhãn: kitchen-card.test.tsx:163, u5-merge.test.ts:129-131, k1.test.tsx:120-124, w1.test.tsx:183-207.
3. `data-testid` `k1-advance-*`, `k1-revert-*`, `k1-remake-*` do test dùng; icon-only cần `aria-label` + `title`.
4. `lucide-react` chưa là phụ thuộc của apps/web; icon hiện có là SVG tự viết (StatusIconBadge, PhotoPlaceholder).
5. Bảng bếp hiện là danh sách món phẳng theo cột (`boardItems`); các mục "Thẻ `TicketCard`/`ItemRow`" ở phần `kitchen-kanban-redesign` bên dưới đã lỗi thời.

## Nợ kỹ thuật
- Thiếu chế độ dev hot reload và `start` ở gốc; build không gắn migrate (intent này).
- Fallback localhost im lặng; không kiểm tra lúc khởi động (intent qr-localhost-link).
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Quyền bếp lặp ở ba nơi; sắp xếp lặp giữa server và web.
