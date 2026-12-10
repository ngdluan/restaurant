# Thiết kế khả năng mở rộng — U5 `u5-kitchen-waiter`

Nguồn: `scalability-requirements.md` của U5 (NFR8.13–NFR8.15), nền của U1–U4 (NFR8.1, NFR8.9, NFR8.11).

Một tiến trình, một máy; không mở rộng ngang. Mục tiêu NFR8.1 (20 bàn, 40 phiên, 60 thiết bị) giữ nguyên.

| Việc | Thiết kế | Yêu cầu |
|---|---|---|
| K1 ×3, W1 ×3 cùng mở | Mỗi kết nối SSE là một đăng ký trong `RealtimeHub`; sự kiện phát một lần tới danh sách đăng ký của kênh. Thêm 6 màn là thêm 6 đăng ký, không thêm truy vấn | NFR8.13 |
| `kitchen` 100 món | `board()` một truy vấn theo điều kiện, `toView` một truy vấn hủy; kích thước ≤ 64 KB (performance-design.md mục 4) | NFR8.13, NFR2.26 |
| W1 40 phiên | `staff` tải lại mỗi sự kiện; `pendingCancelRequests` một truy vấn (U4); đo NFR2.27, có phương án gộp `readyItems` | NFR8.14 |
| Dữ liệu mẫu | `demo` và `load-demo` thêm món đủ trạng thái, Remake, yêu cầu hủy các loại quyết định, món Take away, kịch bản "All →" | NFR8.15 |
| Trần kỹ thuật | Thân 8 KB, 240 lệnh trạng thái mỗi tài khoản mỗi phút (security-design.md mục 3, 4) | NFR6.31, NFR6.32 |

Không thêm bảng, chỉ mục hay hàng đợi; không có migration.
