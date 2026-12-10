# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test (43 mục), apps/web/test (31+ tệp), packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp gắn mã BR/AC.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `dish-edit-redesign`
1. Mô hình dữ liệu chưa đủ: `dish.imagePath` một ảnh; `dish.ingredientIds` là cột JSON (không khoá ngoại, không định lượng); `category` chỉ `name`; `ingredient` chỉ `name`/`unit` (không ảnh, không tồn kho). Cần migration và có thể di chuyển dữ liệu từ `ingredientIds` sang bảng liên kết (packages/db/src/schema/menu-catalog.ts).
2. Đường ảnh đã chắc: nhận diện loại từ nội dung (`sniffImage`), giới hạn byte/điểm ảnh, WebP 400/800/1200 qua `Bun.Image`, ghi tạm rồi đổi tên, xoá sau commit, dọn mồ côi theo prefix. Chỉ prefix `dish-`/`logo-`; ảnh danh mục/nguyên liệu/nhiều ảnh cần prefix và `UPLOAD_EXTENSIONS` mới, `parseUploadName` (chỉ `dish` có biến thể `-wN`) và `purgeOrphans` phải biết các prefix và bảng tham chiếu mới (nếu không, ảnh mới bị coi là mồ côi và bị xoá lúc khởi động).
3. Route ảnh hiện gắn vào một món (`PUT /admin/dishes/{id}/image`); Drawer dùng chung cho mọi upload cần route upload chung hoặc theo từng đối tượng, thân thô một tệp mỗi lần (giới hạn `DISH_IMAGE_BODY_BYTES`); nhiều tệp = nhiều request. Tìm Pixabay phải ở server (khoá bí mật), tải ảnh về qua server, chống SSRF (chỉ host Pixabay) và qua cùng `sniffImage`/resize.
4. `DishFormScreen` lưu hai bước (JSON rồi ảnh); khi ảnh lỗi món vẫn đã lưu. Với nhiều ảnh và định lượng cần giữ nguyên ngữ nghĩa lỗi từng phần.
5. AI fill chỉ cho món (`AiFillBodySchema {name}`); AI fill danh mục là endpoint/schema mới; nên theo mẫu `ai-routes.ts` (không write transaction, log chỉ số liệu, `ASSISTANT_UNAVAILABLE` khi lỗi).
6. UI thiếu: Drawer, carousel, Dialog/Select chung; viết tay kiểu shadcn nên thêm component theo cùng mẫu (cva + `cn`), `data-testid` giữ ổn định. Test cũ khoá `m5-*` (m5.test.tsx, u8-fill.test.tsx) và `m4`, `m6`: cần cập nhật có chủ đích.
7. Chuỗi UI tiếng Anh cứng (team.md); không i18n.
8. Một số tệp bảng, `IconButton`, `ACTION_ICONS` và các view sửa vẫn chưa commit (git status); thay đổi chồng lên.

## Phát hiện từ các intent trước (rút gọn)
- `action-icon-buttons`: nút hành động bảng chuyển icon, cần `aria-label` + `title`, giữ `data-testid`, giữ `aria-pressed` ở toggle M4; hai kiểu import lucide cùng tồn tại.
- `common-data-table`: `pagination.tsx` nhãn tiếng Anh cứng; realtime cần `getRowId` ổn định.
- `dev-prod-modes`: đã xử lý ở commit 91becea (chưa kiểm lại); `data/`, `backups/`, `logs/` git-ignored.
- `kitchen-*`: gom ticket ở server `board()` và web `regroup()`; quyền bếp hardcode ba nơi; nhãn ở lib/kitchen.ts còn cho `ItemMenu` (W1).
- `qr-localhost-link`: `joinBaseUrl` rơi về localhost âm thầm.

## Nợ kỹ thuật
- Dữ liệu nguyên liệu của món là JSON không ràng buộc; một ảnh/món.
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Quyền bếp lặp ba nơi; sắp xếp lặp giữa server và web.
- Danh sách còn lại (orders, cart, W1, M3, M1) chưa dùng bảng chung.
- Fallback localhost im lặng của QR.
