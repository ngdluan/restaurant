# Quyết định công nghệ — U2 `u2-staff-shop-floor`

Nguồn: stack đã chọn từ đầu và bảng quyết định của U1 (`construction/u1-walking-skeleton/nfr-requirements/tech-stack-decisions.md`); NFR9–NFR11, NFR13 trong `requirements.md`; `functional-spec.md` và `rules.md` của U2.

U2 không thêm thư viện hay công cụ mới. Các lựa chọn dưới đây là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Nhận file logo | Phân tích multipart có sẵn của Bun và Elysia, kèm giới hạn thân riêng cho một route | Không cần thư viện tải lên; giới hạn kiểm trước khi đọc hết thân (NFR6.16) |
| Xác định định dạng ảnh | Mã tự viết đọc chữ ký đầu file (JPEG, PNG, WebP) và 4 KB đầu cho SVG | Bốn định dạng cố định; không cần thư viện xử lý ảnh, và không biến đổi ảnh nên không có bề mặt tấn công của bộ giải mã |
| Lưu logo | File trên đĩa trong `data/`, tên ngẫu nhiên, đường dẫn trong `ShopSettings` (Q1 A) | Đơn giản, dễ thay; ghi chú rằng sao lưu SQLite không kèm logo |
| Phục vụ logo | Route `GET /uploads/{file}` của Elysia, U3 dùng lại cho ảnh món | Cùng một chỗ giữ header an toàn (NFR6.15) |
| Chuẩn hóa tên bàn | Chuẩn hóa NFC và chữ thường theo tiếng Việt bằng hàm có sẵn của JavaScript | Đúng với tên có dấu; không cần thư viện |
| Tính tương phản màu | Hàm tự viết theo công thức độ sáng tương đối của WCAG, chạy ở giao diện | Một hàm ngắn; không cần thư viện màu |
| Form quản trị | shadcn/ui (viết tay kiểu shadcn như ở U1) và hộp thoại gốc `<dialog>` | Nhất quán với U1; lỗi theo từng trường dưới ô nhập (NFR10.2) |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.2 | Màn A1, M7, M8 dùng được trên Chrome máy tính và trên điện thoại hay máy tính bảng của Quản lý: không phải kéo ngang, các nút ≥ 44 px (cùng mức với NFR9.1 của U1). | Kiểm tay trên thiết bị; xem lại khi chạy tải của U1 |
| NFR10.2 | Mỗi ô nhập ở A1, M7, M8 có nhãn gắn với ô; lỗi theo trường hiện ngay dưới ô đó và được đọc cùng ô (NFR10.1 của U1: trạng thái không chỉ thể hiện bằng màu; cảnh báo tương phản có chữ, không chỉ màu). | Kiểm tay và test render có `data-testid` |
| NFR11.2 | Màn quản trị chạy trên Chrome máy tính (nền tảng chính của Quản lý) và trên Safari iOS 17+, Chrome Android 13+ như NFR11.1 của U1; việc chọn file logo dùng ô chọn file gốc của trình duyệt. | Kiểm tay |
| NFR13.2 | U2 không có tiền. Thời điểm lưu theo UTC như NFR13.1 của U1; `createdAt` của tài khoản dùng cùng `clock.ts`. | Đọc code |
