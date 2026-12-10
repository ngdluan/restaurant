# Yêu cầu khả năng mở rộng — U1 `u1-walking-skeleton`

Nguồn: NFR8 trong `requirements.md`; mô hình dữ liệu và luồng trong `functional-spec.md`; quy tắc giữ khóa idempotency trong `rules.md` (BR9.1) và `contract-summary.md`.

Bản demo chạy một tiến trình máy chủ trên máy của người làm, với một file SQLite. Không có yêu cầu mở rộng ngang.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.2 | Một tiến trình máy chủ giữ được 60 kết nối SSE đồng thời mà không rớt kết nối trong 10 phút. | Chạy 60 kết nối mô phỏng 10 phút |
| NFR8.3 | Dữ liệu tăng trong một ca không làm chậm thao tác: bảng `IdempotencyRecord` xóa bản ghi quá 24 giờ; bảng bếp chỉ đọc đơn của ngày hiện tại (BR6.4). | Test xóa bản ghi cũ; xem chỉ mục cho truy vấn bảng bếp |
| NFR8.4 | Ghi vào SQLite đi qua một kết nối ghi duy nhất, để giao dịch không tranh khóa. | Xem lại mã |

Ngoài phạm vi: nhiều tiến trình, nhiều máy, và cơ sở dữ liệu khác SQLite.
