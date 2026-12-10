# Giám sát — U7 `u7-recommendations`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U7 (NFR14.26–NFR14.29, NFR2.29–NFR2.34); giám sát của U1–U5: nhật ký JSON ra stdout, `latency-report`, không dịch vụ giám sát ngoài.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 hai route gợi ý | `durationMs` theo `route` trong dòng `request`; `latency-report` | ≤ 150 ms (NFR2.29) | Gợi ý không được làm chậm menu và giỏ |
| Tỷ lệ trúng bộ nhớ đệm Most Ordered | trường `cached` của `recommend.most_ordered` | Không ngưỡng (kỳ vọng cao) | Xác nhận đệm 60 giây hoạt động |
| Tỷ lệ `source = bestPick` ở `together` | trường `source` của `recommend.together` | Không ngưỡng | Cao nghĩa là lịch sử còn ít, bình thường với demo mới |
| Số lỗi 5xx của hai route | dòng lỗi có mã (NFR14.27) | 0 khi dùng bình thường | Lỗi gợi ý bị che ở giao diện, cần thấy ở nhật ký |
| Trạng thái công tắc | dòng khởi động `config.recommendations` (NFR14.29) | Khớp ý định | Tránh tắt nhầm khi demo |
| p95 `POST /sessions/*/cart/lines` và `/orders` | `latency-report` | Không xấu đi (NFR2.2, NFR2.34) | Xác nhận U7 không ảnh hưởng đặt món |

## Nhật ký

Các dòng `recommend.most_ordered` và `recommend.together` mang `requestId`, số phần tử và `source` hoặc `cached`; không có id món, giỏ hay nhãn thiết bị (NFR14.26).

## Cảnh báo và bảng điều khiển

Không thêm. Người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U5.
