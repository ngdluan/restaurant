# Giám sát — U4 `u4-sessions-cart`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U4 (NFR14.18–NFR14.20); giám sát của U1–U3: nhật ký JSON ra stdout, `latency-report`, không dịch vụ giám sát ngoài.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 route ghi giỏ và gửi đơn | `durationMs` theo `route` trong dòng `request`; `latency-report` | ≤ 300 ms (NFR2.16) | Thao tác khách dùng nhiều nhất |
| Độ trễ `cart.changed` | Test integration hai kết nối SSE | ≤ 2 giây (NFR2.17) | Giỏ chung phải đồng bộ giữa các điện thoại |
| p95 `GET /tables` có `pendingCancelRequests` | `latency-report` | ≤ 300 ms (NFR2.18) | Màn nhân viên |
| Số dòng `rate_limited` | `grep rate_limited logs/demo-*.log` | 0 khi dùng bình thường | Dấu hiệu lạm dụng hay lỗi vòng lặp ở máy khách (NFR14.20) |
| Lỗi `STATUS_CONFLICT` ở gửi đơn | Dòng lỗi có mã (NFR14.19) | Thấp, không đo ngưỡng | Hai thiết bị sửa giỏ cùng lúc |

## Nhật ký

Các dòng `cart.line.*`, `cart.submit`, `cancel.*`, `join.*`, `invite.create` (NFR14.18) mang `requestId`; không có token hay ghi chú đầy đủ.

## Cảnh báo và bảng điều khiển

Không thêm. Người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U3.
