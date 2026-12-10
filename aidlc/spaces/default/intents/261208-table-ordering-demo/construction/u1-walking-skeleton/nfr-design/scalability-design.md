# Thiết kế khả năng mở rộng — U1 `u1-walking-skeleton`

Nguồn: `scalability-requirements.md` (NFR8.1–NFR8.4); `performance-requirements.md`; mô hình dữ liệu trong `functional-spec.md`; ràng buộc một tiến trình (ADR-011) trong `components.md` và `contract-summary.md`.

Kiến trúc cố ý chỉ mở rộng theo chiều dọc: một tiến trình Bun, một file SQLite trên máy người làm. Quy mô NFR8 nằm xa giới hạn của cách này.

| ID | Thiết kế |
|---|---|
| NFR8.1 | Kiểm bằng script `scripts/load-demo.ts`: nạp dữ liệu phóng to (20 bàn, 40 phiên, 200 món), mở 60 luồng SSE, chạy kịch bản NFR1.1 song song, rồi đọc p95 từ log. Tham số `--minutes 10` giữ 60 luồng trong 10 phút và đếm luồng bị rớt (NFR8.2). |
| NFR8.2 | Mỗi luồng SSE là một `ReadableStream` trong tiến trình; Bun không giới hạn số luồng ở mức 60. Không có thời hạn đóng luồng phía máy chủ, chỉ heartbeat 15 giây để tunnel không cắt kết nối. `idleTimeout` của `Bun.serve` phải lớn hơn chu kỳ heartbeat (đặt 60 giây), hoặc tắt riêng cho route SSE. Mặc định của Bun có thể ngắn hơn 15 giây; Code Generation xác nhận theo tài liệu hiện hành, và `load-demo --minutes 10` kiểm không có luồng nào bị rớt. |
| NFR8.3 | Tác vụ dọn chạy mỗi giờ trong tiến trình: xóa `IdempotencyRecord` cũ hơn 24 giờ. Truy vấn bảng bếp lọc theo `statusChangedAt` của ngày hiện tại (UTC+7), có chỉ mục. |
| NFR8.4 | Tiến trình máy chủ dùng một kết nối `bun:sqlite` duy nhất cho cả đọc và ghi, với thân transaction đồng bộ (xem `reliability-design.md`). Script vận hành mở kết nối riêng. `seed` và `reset-password` chạy được khi máy chủ đang chạy, nhờ `BEGIN IMMEDIATE` và `busy_timeout`. `db:migrate` chỉ chạy khi máy chủ đã dừng. |

## Ngưỡng cần xem lại

Nếu sau này cần nhiều tiến trình, bus sự kiện, transaction xuyên khối và bộ đếm (ADR-006, ADR-009) phải thay cùng lúc. Việc này nằm ngoài phạm vi bản demo.
