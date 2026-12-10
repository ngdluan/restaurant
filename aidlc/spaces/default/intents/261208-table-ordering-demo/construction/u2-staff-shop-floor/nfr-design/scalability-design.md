# Thiết kế khả năng mở rộng — U2 `u2-staff-shop-floor`

Nguồn: `scalability-requirements.md` của U2 (NFR8.5, NFR8.6) và nền của U1 (một tiến trình, một kết nối SQLite; mục tiêu NFR8.1 và NFR8.4).

U2 không thêm tải đáng kể, nên không có kiến trúc mở rộng mới.

| Vấn đề | Quyết định |
|---|---|
| Quy mô dữ liệu (NFR8.5) | ≤ 50 tài khoản và ≤ 50 bàn chưa lưu trữ. Danh sách trả hết, không phân trang, không chỉ mục thêm ngoài `username` và `nameKey` đã duy nhất. Test với 50 tài khoản và 50 bàn đo p95 của hai route danh sách |
| Đĩa dùng cho logo (NFR8.6) | Thư mục `data/uploads/` chứa một file logo đang dùng; file cũ xóa sau khi cập nhật; file mồ côi dọn khi khởi động (`reliability-design.md` mục 2). Tối đa một file đang dùng cộng một file đang thay thế (≤ 4 MB) |
| Bộ nhớ khi tải lên | Mỗi lần tải logo giữ tối đa 2 MB + 64 KB trong bộ nhớ (`readLimited`); tải đồng thời nhiều lần cũng bị chặn bởi việc chỉ Manager trở lên gọi được và không có giới hạn tốc độ riêng (quyết định ở `security-requirements.md`) |
| Kết nối SSE | Kiểm lại vai trò ở heartbeat bằng **một** truy vấn cho cả tập kết nối nhân viên, nên chi phí không tăng theo số kết nối ở NFR8 (≤ 60) |
| Nhiều quán | Ngoài phạm vi: mỗi bản cài phục vụ một quán, `ShopSettings` có đúng một bản ghi |

Không có ngưỡng tự động mở rộng, phân vùng dữ liệu hay phân phối tải.
