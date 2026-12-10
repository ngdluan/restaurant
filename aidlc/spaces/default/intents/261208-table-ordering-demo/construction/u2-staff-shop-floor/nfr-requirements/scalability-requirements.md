# Yêu cầu khả năng mở rộng — U2 `u2-staff-shop-floor`

Nguồn: NFR8 trong `requirements.md`; `entities.md` và `rules.md` của U2; mục tiêu nền của U1 (NFR8.1–NFR8.4).

U2 chỉ thêm dữ liệu quản trị rất nhỏ, nên không thêm mục tiêu mở rộng. Mã số nối tiếp mã của U1.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.5 | Dữ liệu U2 ở quy mô demo: tối đa 50 tài khoản nhân viên, 50 bàn chưa lưu trữ (NFR8 nói 20 bàn dùng cùng lúc, thêm chỗ cho bàn lưu trữ), một bản ghi `ShopSettings`, một file logo đang dùng. Danh sách tài khoản và bàn trả toàn bộ, không phân trang. | Test với 50 tài khoản và 50 bàn: các route danh sách vẫn đạt NFR2.5 |
| NFR8.6 | Đĩa dùng cho logo bị giới hạn: tối đa một file logo đang dùng cộng file đang thay thế trong lúc ghi (≤ 4 MB). File cũ bị xóa sau khi cơ sở dữ liệu đã cập nhật (BR12.3); file mồ côi sót lại do lỗi giữa chừng không làm hỏng chức năng và được dọn khi máy chủ khởi động: mọi file logo trong `data/` không được `ShopSettings` tham chiếu đều bị xóa. Ngược lại, nếu `logoPath` trỏ tới file không còn (ví dụ sau khi khôi phục bản sao lưu SQLite, vốn không kèm logo), giao diện coi như chưa có logo và hiện chữ cái đầu của tên quán (BR12.5) thay vì ảnh vỡ. | Test: thay logo nhiều lần thì thư mục chỉ còn một file logo; file mồ côi bị dọn khi khởi động; `logoPath` trỏ tới file thiếu thì `GET /shop` trả không có logo |

Không có kế hoạch mở rộng nhiều quán trong một bản cài (yêu cầu nói mỗi bản cài phục vụ một quán).
