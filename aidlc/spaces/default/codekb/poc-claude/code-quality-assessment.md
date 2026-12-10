# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test (nhiều tệp), packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp gắn mã BR/AC.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `category-edit-form`
1. LỖI form danh mục bị xoá trắng sau khi chọn ảnh Pixabay (nguyên nhân gốc, độ tin cậy cao, chưa tái hiện bằng chạy thực):
   - `<form onSubmit={onSubmitCategory}>` ở menu-admin-view.tsx:357 chứa `ImageField` (dòng 404); `ImageField` render `ImageDrawer` (image-field.tsx:86-95), mà `DrawerContent` render qua `DrawerPrimitive.Portal` (drawer.tsx:37).
   - `PixabayPanel` có `<form onSubmit>` riêng (image-drawer.tsx:276-282) với nút `type="submit"` "Search" (291-298); handler chỉ `preventDefault`, không `stopPropagation`. React nổi bọt `submit` qua Portal theo React tree lên `onSubmitCategory`.
   - `submitCategory` (_staff.m4.tsx:66-88) lưu/tạo danh mục rồi `resetCategoryForm()` (57-64, gọi ở 87) xoá `name`, `description`, `editing`, `editingImage`, `image`. Với tên rỗng thì ra lỗi validation thay vì lưu.
   - Cùng mẫu tiềm ẩn ở `IngredientsView` (ingredients-view.tsx:176, 209); M5 an toàn vì `ImageDrawer` nằm ngoài form (dish-form-view.tsx:326-336).
2. Hành vi UI cần đổi: tab mặc định `categories` (menu-admin-view.tsx:94) -> `dishes`; form danh mục luôn hiện (355-427) -> chỉ hiện sau "Add category" (chưa có nút) hoặc icon sửa (`m4-rename-*`, 169-175), đóng sau thêm/lưu (`resetCategoryForm`) hoặc Cancel. Cần cờ "form mở" mới (ở `MenuAdminScreen` hoặc `MenuAdminView`), và `onEditCategory` phải mở form và chuyển sang tab Categories nếu cần.
3. Test không bắt được lỗi: m4.test.tsx, menu-admin-tabs.test.tsx, image-drawer.test.tsx dùng `renderToStaticMarkup`; không có test tương tác cho submit lồng. Test hiện khoá hành vi cũ: `menu-admin-tabs.test.tsx:75-83` (Categories chọn đầu tiên, panel dishes `hidden`), `:109-111` (form danh mục luôn render `m4-category-description`, `m4-category-image-field`, `m4-category-ai`), `m4.test.tsx:150-154` ("New category" khi `editingCategory` null). Cần cập nhật có chủ đích và thêm test hồi quy (cấu trúc: Drawer không nằm trong form, hoặc mô phỏng submit nổi bọt).
4. `suggestedQuery` của `PixabayPanel` chỉ là giá trị khởi tạo `useState` (image-drawer.tsx:238); đổi tên danh mục khi drawer mở không cập nhật ô tìm kiếm (nhỏ).

## Phát hiện liên quan intent `dish-edit-redesign` (lần quét trước, rút gọn; một phần đã xử lý ở bda241b)
1. Mô hình dữ liệu lúc đó chưa đủ: `dish.imagePath` một ảnh; `dish.ingredientIds` JSON; `category` chỉ `name`; `ingredient` chỉ `name`/`unit` (packages/db/src/schema/menu-catalog.ts, chưa kiểm lại).
2. Đường ảnh chắc: nhận diện loại từ nội dung (`sniffImage`), giới hạn byte/điểm ảnh, WebP 400/800/1200 qua `Bun.Image`, ghi tạm rồi đổi tên, xoá sau commit, dọn mồ côi theo prefix; ảnh mới cần prefix/`UPLOAD_EXTENSIONS`/`purgeOrphans` đúng.
3. Pixabay ở server (khoá bí mật), tải ảnh qua server, chống SSRF theo `PIXABAY_IMAGE_HOSTS` (pixabay.ts:34-42), qua cùng `sniffImage`/resize.
4. `DishFormScreen` lưu hai bước (JSON rồi ảnh); khi ảnh lỗi món vẫn đã lưu.
5. UI viết tay kiểu shadcn (cva + `cn`), `data-testid` giữ ổn định; test cũ khoá `m5-*`, `m4`, `m6`.
6. Chuỗi UI tiếng Anh cứng (team.md); không i18n.
7. Một số tệp bảng, `IconButton`, `ACTION_ICONS` và các view sửa có thể vẫn chưa commit (git status); thay đổi chồng lên.

## Phát hiện từ các intent trước (rút gọn)
- `action-icon-buttons`: nút hành động bảng chuyển icon, cần `aria-label` + `title`, giữ `data-testid`, giữ `aria-pressed` ở toggle M4; hai kiểu import lucide cùng tồn tại.
- `common-data-table`: `pagination.tsx` nhãn tiếng Anh cứng; realtime cần `getRowId` ổn định.
- `dev-prod-modes`: đã xử lý ở commit 91becea (chưa kiểm lại); `data/`, `backups/`, `logs/` git-ignored.
- `kitchen-*`: gom ticket ở server `board()` và web `regroup()`; quyền bếp hardcode ba nơi; nhãn ở lib/kitchen.ts còn cho `ItemMenu` (W1).
- `qr-localhost-link`: `joinBaseUrl` rơi về localhost âm thầm.

## Nợ kỹ thuật
- Thiếu test tương tác cho form có Drawer/Portal; lỗi nổi bọt submit qua Portal tái diễn được ở M6.
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Quyền bếp lặp ba nơi; sắp xếp lặp giữa server và web.
- Danh sách còn lại (orders, cart, W1, M3, M1) chưa dùng bảng chung.
- Fallback localhost im lặng của QR.
