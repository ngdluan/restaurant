# Hướng dẫn test: sửa lỗi form danh mục ở màn menu (M4)

## Khung test

- Bộ chạy: `bun test` (đã có sẵn, không cần cấu hình mới). Render tĩnh bằng `react-dom/server` (`renderToStaticMarkup`), không có DOM.
- Chiến lược: Minimal cộng test hồi quy cho lỗi (phạm vi bugfix). Khoảng 8 test web.

## Lệnh chạy (chạy từ thư mục gốc workspace)

```
bun test apps/web/test/image-drawer.test.tsx apps/web/test/menu-admin-tabs.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx
```

Lệnh kiểm tra local theo thực hành của nhóm, chạy trước commit (do Build and Test thực hiện):

```
bun run lint
bun run typecheck
bun run test
```

## Test dự kiến

| Test | Yêu cầu | File |
|---|---|---|
| Submit của form tìm kiếm Pixabay gọi `preventDefault` và `stopPropagation`, rồi tìm kiếm đúng một lần | FR1.2, FR4.1, NFR1 | `image-drawer.test.tsx` |
| Tab Dishes active mặc định, tab Categories không active | FR2.1 | `menu-admin-tabs.test.tsx` |
| Form danh mục không có trong markup khi `categoryFormOpen` là false | FR3.1 | `menu-admin-tabs.test.tsx` |
| Nút "Add category" có trong tab Categories khi form đóng và ẩn khi form mở | FR3.2 | `menu-admin-tabs.test.tsx` |
| Form mở ở chế độ sửa hiện "Rename category", dữ liệu đã load và nút Cancel | FR3.3, FR3.5 | `m4.test.tsx` |
| Form mở ở chế độ tạo cũng có nút Cancel | FR3.5 | `m4.test.tsx` |
| Form có mô tả, ảnh và nút AI fill khi mở; lỗi AI hiện | FR1.1, FR1.3 | `menu-admin-tabs.test.tsx` (cập nhật) |
| Test cũ vẫn xanh (M6, M5 không đổi hành vi) | NFR2 | `m6.test.tsx` |

## Kiểm tra thủ công (route, không có test tự động)

Route `_staff.m4.tsx` giữ trạng thái mở/đóng form nên chưa có test render riêng. Kiểm tra thủ công khi chạy app (`bun run dev`):

1. Mở `/m4`: tab Dishes active; tab Categories không có form.
2. Tab Categories: bấm "Add category", form hiện; Cancel đóng form.
3. Bấm icon sửa một danh mục, form hiện với dữ liệu; bấm "add image", tìm kiếm và chọn ảnh Pixabay: tên, mô tả không bị xoá và danh mục không bị lưu; bấm Save, form đóng.
4. Sửa danh mục A, rồi bấm icon sửa B: form chuyển sang B.
5. Lưu lỗi (tên trống hoặc trùng): form vẫn mở, giữ dữ liệu, hiện lỗi.
6. Lặp lại bước 3 ở màn nguyên liệu (`/m6`) với ảnh Pixabay.

## Mức phủ

Nhóm không đặt mức phủ tối thiểu (thực hành của nhóm). Không có ngưỡng phủ để kiểm tra.

## Dữ liệu và mock

- Dùng dữ liệu thử (không dùng dữ liệu khách hàng thật).
- Sự kiện submit giả cho test hồi quy: đối tượng có `preventDefault` và `stopPropagation` ghi lại số lần được gọi.
