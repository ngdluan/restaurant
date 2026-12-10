# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test (nhiều tệp), packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp gắn mã BR/AC/FR.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `ingredient-category-form`
1. "Title" của danh mục chưa tồn tại ở bất kỳ tầng nào: schema (`category` chỉ `name`, `description`, `imagePath`), contracts, core, route, view. Ô Name hiện mang nhãn "Rename category"/"New category" (menu-admin-view.tsx:379), có thể là thứ người dùng gọi là thiếu "title". Cần quyết định ở requirements: đổi nhãn (UI thuần) hay thêm cột `title` (đa tầng + migration). Chuỗi giao diện bằng tiếng Anh cứng, không i18n.
2. Hai form lặp bố cục: cùng `Card` + `flex flex-col gap-3`, cùng khối `ImageField` và khối lỗi ảnh (menu-admin-view.tsx:421-432, ingredients-view.tsx:222-233). Cơ hội dùng chung bố cục hai cột; `DishFormView` (dish-form-view.tsx:180) là mẫu.
3. `ImageField` (image-field.tsx:58-70) tách placeholder không tương tác khỏi nút "Add image"; yêu cầu mới là placeholder là nút bấm (bỏ nút riêng khi chưa có ảnh). Mẫu sẵn: `dish-upload-tile` (dish-carousel.tsx:62-75). Cần giữ truy cập: `<button type="button">` có `aria-label`, mục tiêu chạm tối thiểu 44 px (NFR9.1, `min-h-11`), focus ring.
4. Test khoá markup hiện tại (cần cập nhật có chủ đích): `menu-admin-tabs.test.tsx:122-124` (`m4-category-description`, `m4-category-image-field`, `m4-category-ai`), `m4.test.tsx:150-172` (nhãn "Rename category"/"New category", `m4-category-name-error`, `m4-category-cancel`), `m6.test.tsx:72-105` (`m6-name-error`, `m6-form`, `m6-cancel`, `m6-add`), `image-drawer.test.tsx`. Không test nào khẳng định nút "Add image"/"Change image"; không e2e nào tham chiếu "Add image". Mọi test UI là static markup, không có test tương tác cho `ImageField`.
5. Ràng buộc cần giữ khi chuyển markup: Drawer render qua Portal trong cây React của form; `submitPixabaySearch` (image-drawer.tsx:227-236) chặn nổi bọt submit. Mọi `Button` mặc định `type="button"`.
6. `suggestedQuery` của `PixabayPanel` chỉ là giá trị khởi tạo `useState`; đổi tên khi drawer mở không cập nhật ô tìm kiếm (nhỏ).
7. Nhận xét chất lượng (apps/web phần đã đọc): đặt tên rõ (good), view thuần + screen tách rõ (good), xử lý lỗi theo trường qua `fieldErrors` và banner (good), trùng lặp ở hai form (fair), thiếu test tương tác (fair), không có mã chết hay TODO phát hiện trong tệp đã đọc.

## Phát hiện từ các intent trước (rút gọn)
- `category-edit-form`: lỗi form bị xoá trắng khi tìm Pixabay đã sửa ở 6d39eef (chặn nổi bọt, tab mặc định Dishes, form mở theo yêu cầu).
- `dish-edit-redesign`: đường ảnh chắc (nhận diện loại từ nội dung, giới hạn byte/điểm ảnh, WebP 400/800/1200, ghi tạm rồi đổi tên, xoá sau commit, dọn mồ côi); Pixabay ở server chống SSRF theo `PIXABAY_IMAGE_HOSTS`; `DishFormScreen` lưu hai bước.
- `action-icon-buttons`: nút hành động bảng là icon, cần `aria-label` + `title`, giữ `data-testid`, giữ `aria-pressed` ở toggle M4.
- `common-data-table`: `pagination.tsx` nhãn tiếng Anh cứng; realtime cần `getRowId` ổn định.
- `dev-prod-modes`: đã xử lý (91becea); `data/`, `backups/`, `logs/` git-ignored.
- `kitchen-*`: gom ticket ở server `board()` và web `regroup()`; quyền bếp hardcode ba nơi.
- `qr-localhost-link`: `joinBaseUrl` rơi về localhost âm thầm.

## Nợ kỹ thuật
- Thiếu test tương tác cho form có Drawer/Portal.
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Quyền bếp lặp ba nơi; sắp xếp lặp giữa server và web.
- Danh sách còn lại (orders, cart, W1, M3, M1) chưa dùng bảng chung.
- Fallback localhost im lặng của QR.
