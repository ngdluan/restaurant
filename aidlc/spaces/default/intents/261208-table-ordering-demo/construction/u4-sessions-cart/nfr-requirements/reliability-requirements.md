# Yêu cầu độ tin cậy — U4 `u4-sessions-cart`

Nguồn: NFR3, NFR4, NFR5, NFR14 trong `requirements.md`; BR19–BR22 trong `rules.md`; `entities.md`; nền của U1–U3 (NFR3.1–NFR3.3, NFR4.1–NFR4.8, NFR5.1–NFR5.3, NFR14.1–NFR14.16). Mã số nối tiếp mã của U3.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR3.4 | Mất kết nối rồi nối lại: điện thoại lấy lại ảnh chụp giỏ, History và cờ "Cancel requested" trong ≤ 5 giây; `cancelRevision` đơn điệu và `mergeItem` so cặp (version, cancelRevision) nên sự kiện đến muộn hay lặp không làm lùi trạng thái và không nhân đôi món. | Test: ngắt SSE, đổi giỏ và yêu cầu hủy, nối lại; so với dữ liệu máy chủ |
| NFR4.9 | Gửi đơn là tất cả hoặc không có gì: kiểm phiên bản giỏ, tạo món, xóa giỏ trong một `writeTx`; gửi lặp cùng Idempotency-Key không tạo đơn thứ hai (NFR4.2); lệch phiên bản trả `STATUS_CONFLICT` kèm `details.cart`. | Test gửi trùng, gửi lệch phiên bản, lỗi giữa chừng |
| NFR4.10 | Tạo, rút, đóng yêu cầu hủy là cập nhật có điều kiện `decision IS NULL` trong `writeTx`; hai yêu cầu đồng thời cho cùng một món chỉ có một thắng (`CANCEL_ALREADY_REQUESTED`); không có đường xóa dòng. Hook `closeCancelRequest("expired")` khi món sang Served chạy sau khi cập nhật trạng thái trong cùng giao dịch và phát sự kiện sau commit. | Test đồng thời; test rollback không phát sự kiện |
| NFR4.11 | Tranh chấp mã mời: hai thiết bị cùng mã trong một `writeTx`, đúng một thắng; thiết bị thua thấy "has already been used". Replay cùng Idempotency-Key trả kết quả đã lưu (kể cả `deviceLabel`, BR19.4/19.8) nhưng chỉ khi phiên còn mở và thiết bị chưa rời. | Test đua hai thiết bị; test replay sau khi phiên đóng |
| NFR5.4 | Checkout hay đóng phiên làm mọi yêu cầu hủy đang mở thành `closed` (BR22.6), khách nhận `SESSION_CLOSED`, nhân viên nhận `CANCEL_REQUEST_CLOSED`; quyền thu hồi hiệu lực ngay ở yêu cầu kế tiếp. | Test sau checkout |
| NFR14.17 | Migration của U4 (bảng yêu cầu hủy, cột ghi chú/`cancelRevision` dẫn xuất nếu cần) chạy qua `db:migrate` với sao lưu `VACUUM INTO` trước (NFR14.2) và chạy hai lần liên tiếp không lỗi. | Test migration hai lần |

Không đặt SLA khả dụng riêng cho U4: chạy chung tiến trình với U1.
