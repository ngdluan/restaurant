# Yêu cầu quan sát được — U5 `u5-kitchen-waiter`

Nguồn: NFR14 trong `requirements.md`; nền của U1–U4 (NFR14.1–NFR14.20). Mã số nối tiếp mã của U4 (NFR14.21 dành cho "không migration" ở `reliability-requirements.md`).

U5 dùng lại nhật ký JSON ra stdout, `request id`, `opLog` và `latency-report` của U1; không thêm công cụ giám sát.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.22 | Mỗi lệnh ghi thành công của U5 ghi một dòng nhật ký có tên thao tác (`item.revert`, `item.remake`, `cancel.approve`, `cancel.reject`, `cancel.expire`), id phiên, id món hoặc id yêu cầu, id nhân viên, và trạng thái trước và sau (với `revert`, `remake`); không ghi nội dung ghi chú món hay ghi chú hủy. | Test bắt dòng nhật ký từng thao tác |
| NFR14.23 | Lỗi từ chối của U5 (`STATUS_CONFLICT` ở lùi, Remake, `advance`; `CANCEL_REQUEST_CLOSED`; `FORBIDDEN`; `RATE_LIMITED`; `SESSION_CLOSED`) ghi `request id` và mã lỗi theo NFR14.5; `rate_limited` tối đa một dòng mỗi khóa mỗi phút (NFR14.20). | Test mỗi lỗi sinh dòng nhật ký có mã |
| NFR14.24 | Số quyết định hủy theo loại (`approved`, `rejected`, `expired`) và số lần `STATUS_CONFLICT` ở nhóm route chuyển trạng thái đếm được bằng `grep` và `jq` trên nhật ký, không cần công cụ thêm. | Chạy lệnh trên nhật ký của `load-demo` |

Không đặt cảnh báo hay bảng điều khiển riêng cho U5.
