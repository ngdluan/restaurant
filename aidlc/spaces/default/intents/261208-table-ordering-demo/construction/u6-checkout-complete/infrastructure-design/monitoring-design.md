# Giám sát — U6 `u6-checkout-complete`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U6 (NFR14.36–NFR14.39, NFR2.44–NFR2.49); giám sát của U1–U8: nhật ký JSON ra stdout, `latency-report`, không dịch vụ giám sát ngoài.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 `POST /sessions/*/checkout` | `durationMs` theo `route` trong dòng `request`; `latency-report` | ≤ 400 ms (NFR2.45) | Quản lý chờ ở quầy khi khách đang trả tiền |
| p95 `GET /sessions/*/checkout-preview` | như trên | ≤ 150 ms (NFR2.44) | M3 tự làm mới sau mỗi sự kiện món |
| Số checkout thành công | dòng `checkout.confirmed` | Khớp số phiên đã đóng trong ca | Đối chiếu tiền với số bản ghi |
| Tổng `total` của `checkout.confirmed` | cộng trường `total` | Khớp tiền mặt thu trong ca (đối chiếu tay) | Bằng chứng NFR1 về tiền đúng |
| Số `CHECKOUT_FAILED` | dòng `checkout.failed` | 0 khi dùng bình thường | Rollback đã giữ dữ liệu nhưng quản lý bị gián đoạn |
| Tỷ lệ `ORDER_CHANGED` | dòng `request` có `errorCode = ORDER_CHANGED` trên tổng yêu cầu checkout | Không ngưỡng (cao nghĩa là ca đông, đơn vào liên tục) | Cho biết M3 có đang bắt kịp đơn mới |
| Số `SESSION_CLOSED` sau checkout | dòng `request` có `errorCode = SESSION_CLOSED` | Không ngưỡng; mọi thao tác ghi sau checkout phải thuộc nhóm này (NFR5.8) | Bằng chứng thu hồi quyền hoạt động và khách còn cố gọi |
| p95 route đặt món và bếp | `latency-report` | Không xấu đi (NFR2.2, NFR2.49) | U6 không được làm chậm đường nóng |

## Nhật ký

Các dòng `checkout.confirmed` (`requestId`, `sessionId`, `total`, `takeAway`, `cancel`, `superseded`), `session.closed` (`sessionId`, `reason`) và `checkout.failed` (`requestId`, `errorClass`). Không có tên món, nhãn thiết bị, ghi chú hay SQL (NFR14.36).

## Lệnh mẫu

```text
# số checkout thành công và tổng tiền
jq -s 'map(select(.msg=="checkout.confirmed")) | {n: length, total: (map(.total)|add)}' server.log
# tỷ lệ ORDER_CHANGED
jq -s '[.[]|select(.route=="POST /sessions/{sessionId}/checkout")] | {all: length, changed: map(select(.errorCode=="ORDER_CHANGED"))|length}' server.log
# số lần bị chặn sau checkout
jq -s 'map(select(.errorCode=="SESSION_CLOSED"))|length' server.log
```

Tên khóa của dòng log theo `logger` hiện có; điều chỉnh khi viết mã nếu khác.

## Cảnh báo và bảng điều khiển

Không thêm. Người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U8.
