# Quyết định công nghệ — U3 `u3-menu-catalog`

Nguồn: stack đã chọn từ đầu, bảng quyết định của U1 và U2 (`construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md`, `construction/u2-staff-shop-floor/nfr-requirements/tech-stack-decisions.md`); NFR9–NFR11, NFR13 trong `requirements.md`; `functional-spec.md` và `rules.md` của U3.

U3 không thêm thư viện hay công cụ mới. Các lựa chọn dưới đây là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Nhận ảnh món | Thân PUT là byte ảnh thô, đọc bằng `readLimited` của U2 với giới hạn 5 MB cộng 64 KB | Không cần multipart hay thư viện tải lên; cùng đường đã chạy cho logo, kể cả đổi lỗi quá lớn thành lỗi ở ô ảnh |
| Xác định định dạng ảnh | Dùng lại hàm đọc chữ ký JPEG, PNG, WebP của U2, bỏ nhánh SVG | Ảnh món không nhận SVG; không cần thư viện xử lý ảnh và không có bộ giải mã ở máy chủ |
| Lưu ảnh | File trên đĩa trong `data/uploads/`, tên `dish-<hex>.<đuôi>`, đường dẫn trong `Dish.imagePath` | Cùng cách với logo (Q1 A của U2); không thêm cột kiểu ảnh vì kiểu suy từ đuôi tên file |
| Phục vụ ảnh | Route `GET /uploads/{file}` của U2, thêm tiền tố `dish-` vào `UPLOAD_PREFIXES` | Cùng một chỗ giữ header an toàn và lưu đệm |
| Chuẩn hóa tên (`nameKey`) | Hàm NFC và chữ thường tiếng Việt của U2 (`table-name-key`), tách ra dùng chung cho món, nhóm, nguyên liệu | Một hàm cho mọi thực thể; giống U2 nên kết quả so sánh nhất quán |
| Tính % giảm | Hàm thuần dùng chung giữa máy chủ và giao diện (`packages/core` hoặc `packages/contracts`), số nguyên, nửa làm tròn lên | Một công thức duy nhất cho máy chủ và bản xem trước ở M5; kiểm bằng test bảng giá trị |
| Chỉ mục duy nhất theo điều kiện | Chỉ mục một phần của SQLite (`WHERE archived = 0`) qua Drizzle, như `dining_table_active_name_key` của U2 | Chỉ món chưa lưu trữ giữ tên; không cần cột phụ |
| Form quản trị | shadcn/ui viết tay kiểu shadcn như ở U1, hộp thoại gốc `<dialog>` cho xác nhận xóa | Nhất quán với U1 và U2; lỗi theo từng trường dưới ô nhập |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.3 | Màn M4, M5, M6 dùng được trên Chrome máy tính và trên điện thoại hay máy tính bảng của Quản lý: không phải kéo ngang, các nút ≥ 44 px (cùng mức NFR9.1 của U1). Thẻ món ở C1 vẫn dùng được một tay trên điện thoại với đủ nhãn (giảm giá, kcal, Best Pick, Sold out). | Kiểm tay trên thiết bị; xem lại khi chạy tải |
| NFR10.3 | Mỗi ô nhập ở M4, M5, M6 có nhãn gắn với ô; lỗi theo trường hiện ngay dưới ô đó. Trên thẻ món, Sold out và giảm giá có chữ, không chỉ thể hiện bằng màu hay độ mờ; nút thêm của món Sold out có `aria-disabled` (NFR10.1 của U1, AC3.1.7). | Kiểm tay và test render có `data-testid` |
| NFR11.3 | Màn quản trị chạy trên Chrome máy tính (nền tảng chính của Quản lý) và trên Safari iOS 17+, Chrome Android 13+ như NFR11.1 của U1; việc chọn ảnh dùng ô chọn file gốc của trình duyệt; C1 hiện đúng nhãn trên cùng các trình duyệt đó. | Kiểm tay |
| NFR13.3 | Giá hiện qua `formatMoney()` của U1 (VND, số nguyên, không số lẻ); giá gốc và giá bán là số nguyên đồng; `discountPct` là số nguyên làm tròn gần nhất (BR15.3). Thời điểm lưu theo UTC như NFR13.1 của U1. | Test `formatMoney` cho giá 100.000.000; test bảng giá trị của hàm tính % giảm |
