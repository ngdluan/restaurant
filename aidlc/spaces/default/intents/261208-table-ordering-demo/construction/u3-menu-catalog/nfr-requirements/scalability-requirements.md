# Yêu cầu khả năng mở rộng — U3 `u3-menu-catalog`

Nguồn: NFR8 trong `requirements.md`; nền của U1 và U2 (NFR8.1–NFR8.6). Mã số nối tiếp mã của U2.

U3 là phần quản lý dữ liệu menu, không có tải riêng. Mục tiêu quy mô của bản demo (20 bàn, 40 phiên, 60 thiết bị, 200 món) do NFR8.1 của U1 giữ; U3 chỉ thêm các điều kiện làm cho 200 món chạy được.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.7 | Menu 200 món, 15 nhóm và 60 nguyên liệu (mỗi món tối đa 30 nguyên liệu) vẫn dùng được: `GET /menu` đạt NFR2.10, M4 và C1 vẽ danh sách dài mà không treo trình duyệt trên điện thoại. M4 không cần phân trang ở mức 200 món; C1 chỉ nạp ảnh lười (NFR2.14). | Test integration với dữ liệu mẫu phóng to (NFR8.1 của U1); kiểm tay trên điện thoại khi chạy tải |
| NFR8.8 | Dữ liệu mẫu phóng to của `demo` và `load-demo` (NFR8.1 của U1) tạo được 200 món đúng ràng buộc tên không trùng của U3: tên sinh ra khác nhau theo `nameKey`. | Chạy `bun run demo` và `load-demo` với dữ liệu phóng to; không lỗi `NAME_TAKEN` |
| NFR8.9 | Thư mục `data/uploads/` có thể chứa tới 200 ảnh 5 MB (1 GB) ở trường hợp xấu nhất. Bản demo không đặt hạn mức đĩa; tài liệu vận hành ghi rõ dung lượng và cách dọn. | Đọc `infrastructure-specification.md` của U3 (viết ở stage Infrastructure Design kế tiếp) |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy, như U1.
