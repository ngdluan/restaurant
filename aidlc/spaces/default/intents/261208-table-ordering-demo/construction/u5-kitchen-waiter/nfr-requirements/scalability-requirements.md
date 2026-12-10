# Yêu cầu khả năng mở rộng — U5 `u5-kitchen-waiter`

Nguồn: NFR8 trong `requirements.md`; nền của U1–U4 (NFR8.1–NFR8.12); `functional-spec.md` (K1, W1 và kênh `staff`). Mã số nối tiếp mã của U4.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.13 | Ở quy mô NFR8.1 (20 bàn, 40 phiên, 60 thiết bị) cộng 3 màn K1 và 3 màn W1 đang mở, mọi lệnh ghi của U5 đạt NFR2.22 và cập nhật đạt NFR2.23; kênh `kitchen` có tới 100 món chưa Cancelled. | Test integration với kết nối SSE nhiều màn; `load-demo` |
| NFR8.14 | W1 với 40 phiên mở, mỗi phiên tới 15 món: tab Sessions và danh sách Ready vẽ và cập nhật đạt NFR2.27; không truy vấn một lần cho mỗi phiên (đã gộp `pendingCancelRequests`, NFR8.11). | Test dữ liệu phóng to |
| NFR8.15 | Dữ liệu mẫu phóng to của `demo` và `load-demo` có món đủ các trạng thái, món đã Remake, yêu cầu hủy chờ, đã Approve, Reject, expired, món Take away, mà không lỗi ràng buộc; `load-demo` có kịch bản "All →" trên thẻ nhiều món. | Chạy `bun run demo` và `load-demo` |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy, như U1. Không giới hạn nghiệp vụ nào mới; trần kỹ thuật là NFR6.31 và NFR6.32.
