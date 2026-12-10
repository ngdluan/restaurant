# Giám sát — U5 `u5-kitchen-waiter`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U5 (NFR14.22–NFR14.24, NFR2.22–NFR2.28); giám sát của U1–U4: nhật ký JSON ra stdout, `latency-report`, không dịch vụ giám sát ngoài.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 `revert`, `remake`, `decision` | `durationMs` theo `route` trong dòng `request`; `latency-report` | ≤ 300 ms (NFR2.22) | Thao tác bếp lặp lại cả ca |
| Độ trễ `item.changed`, `cancel.decided` tới K1, W1, C4 | Test integration nhiều kết nối SSE | ≤ 2 giây (NFR2.23) | Bếp, phục vụ và khách phải thấy cùng một trạng thái |
| p95 snapshot kênh `staff` | `latency-report` (`/realtime/snapshot`) | ≤ 300 ms (NFR2.27) | W1 tải lại ở mỗi sự kiện |
| Kích thước snapshot `kitchen` | Test đo kích thước | ≤ 64 KB (NFR2.26) | K1 với 40 phiên |
| Số dòng `rate_limited` khóa `item-status` | `grep rate_limited logs/demo-*.log` | 0 khi dùng bình thường | "All →" hay vòng lặp lỗi ở máy khách (NFR6.32, NFR14.20) |
| Số `STATUS_CONFLICT` ở nhóm chuyển trạng thái | Dòng lỗi có mã (NFR14.23) | Thấp, không đo ngưỡng | Nhiều người cùng thao tác một món |
| Số quyết định hủy theo loại | Dòng `cancel.approve`, `cancel.reject`, `cancel.expire` (NFR14.24) | Không ngưỡng | Theo dõi tải hủy món |

## Nhật ký

Các dòng `item.revert`, `item.remake`, `cancel.approve`, `cancel.reject`, `cancel.expire` mang `requestId`; không có ghi chú hay token (NFR14.22).

## Cảnh báo và bảng điều khiển

Không thêm. Người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U4.
