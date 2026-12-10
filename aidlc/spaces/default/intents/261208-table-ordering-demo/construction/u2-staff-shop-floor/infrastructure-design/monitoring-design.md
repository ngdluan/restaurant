# Giám sát — U2 `u2-staff-shop-floor`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U2; `logical-components.md`; giám sát của U1 (`monitoring-design.md`: nhật ký JSON ra stdout, `latency-report`, không có dịch vụ giám sát ngoài).

Cách giám sát của U1 giữ nguyên: nhật ký JSON ra `logs/demo-<thời điểm>.log` và script `scripts/latency-report.ts`. Không có dịch vụ thu thập số đo, cảnh báo qua email hay bảng điều khiển; người vận hành đọc nhật ký và báo cáo.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 `GET /admin/accounts`, `GET /admin/tables`, `PATCH` và `DELETE` bàn | `durationMs` theo `route` trong nhật ký | ≤ 300 ms (NFR2.5) | Màn quản trị phải mượt trên điện thoại |
| p95 `POST /admin/accounts`, `PATCH /admin/accounts/{id}` đặt lại mật khẩu | như trên | ≤ 1 giây (NFR2.4) | Chi phí argon2id |
| p95 `PUT /admin/shop/logo` | như trên | ≤ 2 giây (NFR2.6) | Tải logo 2 MB |
| p95 `GET /uploads/{file}` | như trên | ≤ 100 ms (NFR2.7) | Logo hiện trên mọi màn |
| Lần tải trang có đúng một `GET /shop` | test render | 1 (NFR2.8) | Theme không thêm vòng mạng |
| Số dòng `admin.action` mỗi thao tác quản trị đã commit | nhật ký | đúng 1 | Truy vết thao tác (NFR14.8) |
| p95 các route của U1 sau thay đổi | `latency-report` | như NFR2.1, NFR2.2 | Không hồi quy (NFR2.9) |

## Alerts

Không có cảnh báo tự động. Các dòng nhật ký sau là tín hiệu để người vận hành đọc:

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Logo thiếu file | Dòng warn khi khởi động: `logoPath` trỏ tới file không còn | Thấp | Người vận hành: chép lại `data/uploads/` hoặc tải logo mới |
| Trùng khóa tên bàn | `db:migrate` hoặc máy chủ từ chối khởi động vì `ensureTableKeys` | Cao (máy chủ không chạy) | Người vận hành: đổi tên bàn trùng rồi chạy lại |
| Kênh SSE đóng vì mất quyền | Dòng `realtime.channel-closed` với lý do `locked` hoặc `role-changed` | Thông tin | Giải thích vì sao một thiết bị bị đăng xuất |
| Lỗi 5xx ở route quản trị | Dòng `request` mức error | Trung bình | Người vận hành đọc `stack` trong nhật ký |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 thời gian phản hồi route quản trị nhỏ | ≤ 300 ms | Một lần chạy `latency-report` cho một ca demo |
| p95 tạo tài khoản hay đặt lại mật khẩu | ≤ 1 giây | Như trên |
| p95 tải logo | ≤ 2 giây | Như trên |
| p95 `GET /uploads/{file}` | ≤ 100 ms | Như trên |

Đây là mục tiêu cho một ca demo, không phải SLO vận hành dài hạn (không có production).

## Logs & Tracing

- **Nhật ký:** như U1; thêm dòng `admin.action` và `realtime.channel-closed` theo `observability-design.md`. Không ghi mật khẩu, nội dung hay tên file logo, số điện thoại, địa chỉ hay giá trị tên quán (NFR14.9, NFR7.4).
- **Tracing:** chỉ có `requestId` trong mỗi dòng (như U1); không có tracing phân tán.
- **Dashboard:** không có. `latency-report` in bảng p50/p95 theo route, tự gồm các route mới.
