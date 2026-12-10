# Yêu cầu quan sát được — U6 `u6-checkout-complete`

Nguồn: NFR14 trong `requirements.md`; nền của U1–U8 (NFR14.1–NFR14.34). Mã số nối tiếp mã của U8 (NFR14.35 dành cho "không migration" ở `reliability-requirements.md`; NFR14.36 trở đi ở đây).

U6 dùng lại nhật ký JSON ra stdout, `request id`, `opLog` và `latency-report` của U1; không thêm công cụ giám sát.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.36 | Mỗi lần xác nhận ghi một dòng `opLog` có tên thao tác: `checkout.confirmed` (thành công: `request id`, `sessionId`, `total`, số món Take away, số món Cancel, số yêu cầu `superseded`, `durationMs`), `checkout.rejected` (4xx: `request id`, `code`), `checkout.failed` (500: `request id`, tên lớp lỗi). Không ghi nhãn thiết bị, tên món, ghi chú, thân yêu cầu hay SQL. | Test bắt dòng nhật ký từng kết quả |
| NFR14.37 | Đóng phiên ghi một dòng `session.closed` (`sessionId`, `reason = checkout`, số thiết bị đang nghe kênh phiên nếu đếm được) để đối chiếu với sự kiện. | Test bắt dòng nhật ký |
| NFR14.38 | Mọi lần máy chủ từ chối thao tác của phiên đã đóng ghi mã `SESSION_CLOSED` trong dòng `request` của U1 (đã có theo NFR14.23) để đếm được số lần bị chặn; U6 không thêm dòng riêng cho từng lần để khỏi gây ồn. | `grep` và `jq` trên nhật ký test ma trận NFR5.8 |
| NFR14.39 | Số checkout thành công, tỷ lệ `ORDER_CHANGED`, số `CHECKOUT_FAILED` và p95 `POST .../checkout` đếm được bằng `grep`, `jq` và `latency-report` trên nhật ký, không cần công cụ thêm. | Chạy lệnh trên nhật ký của `load-demo` |

Không đặt cảnh báo hay bảng điều khiển riêng cho U6.
