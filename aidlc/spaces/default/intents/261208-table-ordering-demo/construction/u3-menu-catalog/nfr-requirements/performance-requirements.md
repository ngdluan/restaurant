# Yêu cầu hiệu năng — U3 `u3-menu-catalog`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR15–BR18 trong `rules.md`; luồng trong `functional-spec.md`; mục tiêu nền của U1 và U2 (`construction/u1-walking-skeleton/nfr-requirements/`, `construction/u2-staff-shop-floor/nfr-requirements/`). Mã số nối tiếp mã của U2.

Các mục tiêu của U1 (NFR2.1–NFR2.4) vẫn áp dụng cho mọi route U3 thêm vào và không lặp lại. Điều U3 làm khác đi là thay đổi hình dạng của `GET /menu`, route khách đọc nhiều nhất, và thêm tải ảnh 5 MB.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.10 | `GET /menu` với 200 món (NFR8.1), mỗi món có nguyên liệu, trả về trong ≤ 300 ms ở 95% lần đo, cùng cách đo với NFR2.2. Tên nguyên liệu được ghép trong cùng một lần truy vấn hay bộ nhớ, không một truy vấn cho mỗi món. | Test integration có 200 món, 30 nguyên liệu, thời gian trong nhật ký (NFR14.5); `latency-report` của U1 |
| NFR2.11 | Các route quản trị dữ liệu nhỏ của U3 (tạo, sửa, xóa nhóm, món, nguyên liệu; đổi thứ tự nhóm; `PATCH /dishes/{id}/availability`) trả về trong ≤ 300 ms ở 95% lần đo. | Nhật ký thời gian xử lý ghi; `latency-report` |
| NFR2.12 | `PUT /admin/dishes/{id}/image` với file 5 MB xử lý xong (kiểm định, ghi file, cập nhật cơ sở dữ liệu) trong ≤ 3 giây ở 95% lần đo, trên máy chủ local, chưa tính thời gian mạng của người tải lên. | Test integration với file 5 MB có thời gian ghi nhận |
| NFR2.13 | `GET /uploads/{file}` cho ảnh món 5 MB trả về trong ≤ 200 ms ở 95% lần đo khi file đã nằm trong đĩa, và cho phép trình duyệt lưu đệm lâu (cùng header với logo, NFR2.7 của U2) để ảnh không tải lại ở mỗi lần mở C1. | Test integration kiểm header lưu đệm; thời gian trong nhật ký |
| NFR2.14 | Màn khách không tải ảnh 5 MB cho mỗi thẻ ở cỡ ảnh nhỏ một cách vô hạn: ở C1, ảnh món nạp trì hoãn (`loading="lazy"`) và có kích thước hiển thị cố định để không làm trang nhảy; ảnh không được biến đổi lại ở máy chủ (không có bộ xử lý ảnh, xem `tech-stack-decisions.md`). Ngưỡng đo: lần mở C1 đầu tiên chỉ tải các ảnh nằm trong khung nhìn và khoảng đệm, không tải đồng thời cả 200 ảnh. | Đọc code và test render: thuộc tính `loading` và kích thước ở thẻ món; kiểm tay trên điện thoại với menu 200 món (số yêu cầu ảnh khi mở trang) |
| NFR2.15 | Sau khi `GET /menu` và `toDish` của U1 mang thêm trường (NFR2.10), NFR2.1 và NFR2.2 vẫn đạt: các test hiệu năng và kịch bản của U1 chạy lại và không xấu đi. | Chạy lại `bun run verify` và `latency-report` sau thay đổi |

Không đặt mục tiêu hiệu năng cho M4, M5 và M6 ngoài các mục trên.
