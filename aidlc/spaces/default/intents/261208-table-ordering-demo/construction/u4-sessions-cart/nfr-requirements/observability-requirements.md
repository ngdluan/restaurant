# Yêu cầu quan sát được — U4 `u4-sessions-cart`

Nguồn: NFR14 trong `requirements.md`; nền của U1–U3 (NFR14.1–NFR14.17). Mã số nối tiếp mã của U3.

U4 dùng lại nhật ký JSON ra stdout và `request id` của U1; không thêm công cụ giám sát.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.18 | Mỗi thao tác ghi thành công của U4 ghi một dòng nhật ký có tên thao tác (`cart.line.add`, `cart.line.update`, `cart.line.remove`, `cart.submit`, `cancel.request`, `cancel.withdraw`, `cancel.expire`, `join.accept`, `join.switch`, `invite.create`), id phiên, id thiết bị hoặc nhân viên; không ghi token thiết bị và không ghi nội dung ghi chú hủy. | Test bắt dòng nhật ký từng thao tác |
| NFR14.19 | Lỗi từ chối của U4 (`STATUS_CONFLICT` ở gửi đơn, `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED`, `RATE_LIMITED`, `SESSION_CLOSED`) ghi `request id` và mã lỗi theo NFR14.5. | Test mỗi lỗi sinh dòng nhật ký có mã |
| NFR14.20 | Khi trần tốc độ (NFR6.26) từ chối yêu cầu, ghi dòng `rate_limited` kèm khóa (thiết bị hay tài khoản) và route, tối đa một dòng mỗi khóa mỗi phút để không làm đầy nhật ký. | Test 121 yêu cầu chỉ ra một dòng |

Không đặt cảnh báo hay bảng điều khiển riêng cho U4.
