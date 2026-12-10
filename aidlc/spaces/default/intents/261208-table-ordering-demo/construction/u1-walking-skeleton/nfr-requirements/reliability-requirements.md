# Yêu cầu độ tin cậy — U1 `u1-walking-skeleton`

Nguồn: NFR1, NFR3, NFR4, NFR14, NFR16 trong `requirements.md`; BR5.1, BR7.3, BR8.4, BR9.1 trong `rules.md`; edge case trong `functional-spec.md`; mục Idempotency trong `contract-summary.md`; câu trả lời Q4 trong `nfr-requirements-questions.md`.

Bản demo không có cam kết thời gian hoạt động (SLA). Mục tiêu là một ca phục vụ chạy trọn không lỗi.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR1.1 | Kịch bản lát cắt của U1 chạy 3 lần liên tiếp không lỗi: đăng nhập → mở phiên 1-A và 1-B → khách quét QR → đặt món → bếp đổi trạng thái → checkout. Mọi món đúng phiên, đúng số lượng, đúng tổng tiền. Kịch bản đầy đủ có đặt hộ thuộc U5 và U6. | Test đầu-cuối; so tổng ở M3 với tổng tính tay |
| NFR3.2 | Nối lại SSE không mất và không nhân đôi đơn: bỏ sự kiện có `seq` ≤ `seq` của kênh trong ảnh chụp; `epoch` khác thì tải lại toàn bộ (BR7.3). | Test ngắt kết nối giữa 3 thay đổi; test khởi động lại máy chủ |
| NFR4.1 | Gửi đơn, checkout và mở phiên chạy trong một transaction: lỗi giữa chừng không để lại dữ liệu dở (BR5.1, BR8.4). | Test lỗi giả lập giữa transaction |
| NFR4.2 | Gửi lại cùng `Idempotency-Key` trả lại đúng kết quả cũ, không tạo bản ghi mới; cùng khóa với nội dung khác trả `IDEMPOTENCY_KEY_REUSED` (BR9.1). | Test gửi trùng, kể cả gửi đồng thời |
| NFR14.1 | SQLite bật WAL với `synchronous=FULL`: giao dịch đã commit không mất khi tiến trình dừng đột ngột (Q4 B). | Test tắt tiến trình ngay sau commit rồi đọc lại |
| NFR14.2 | Trước mỗi migration, sao chép file SQLite sang bản sao lưu có thời điểm trong tên. Quay lui bằng cách khôi phục bản sao và checkout commit trước (team.md). | Chạy lệnh migration và xem bản sao |
| NFR14.3 | Lỗi ở ranh giới (cơ sở dữ liệu, đọc `.env`) được xử lý rõ: thiếu biến bắt buộc thì máy chủ dừng khi khởi động và báo tên biến; lỗi không lường trước trả 500 `INTERNAL` theo phong bì lỗi (BR9.2) và ghi log. | Test khởi động thiếu biến; test lỗi giả lập |
| NFR16.1 | Code Generation của U1 chỉ bắt đầu khi bản ghi kết quả của S1–S4 (Bolt 0) có trạng thái đạt hoặc không đạt, kèm phương án dự phòng. | Xem bản ghi spike |
