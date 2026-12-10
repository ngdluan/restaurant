# Yêu cầu khả năng mở rộng — U6 `u6-checkout-complete`

Nguồn: NFR8 trong `requirements.md`; nền của U1–U8 (NFR8.1–NFR8.24); `functional-spec.md` (checkout nhiều món, đóng phiên có nhiều thiết bị). Mã số nối tiếp mã của U8 (NFR8.25 trở đi).

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.25 | Ở quy mô NFR8.1 (20 bàn, 40 phiên, 60 thiết bị, 200 món) checkout đúng với phiên lớn nhất: 60 dòng món, 20 món chưa phục vụ, 5 yêu cầu hủy đang chờ, 6 thiết bị của phiên; đạt NFR2.44 và NFR2.45. Giới hạn cứng 200 quyết định mỗi yêu cầu (NFR6.53) lớn hơn mọi phiên thật ở quy mô này. | Test dữ liệu phóng to; `load-demo` có kịch bản checkout |
| NFR8.26 | Đóng một phiên khi 60 thiết bị đang nghe (một phần thuộc phiên đó, một phần là bếp và nhân viên): `session.closed` đến mọi thiết bị liên quan trong ≤ 2 giây (NFR2.47); thiết bị của phiên khác trên cùng bàn không nhận `session.closed` của phiên này và vẫn đặt được. Kênh SSE của phiên đã đóng được dọn khi thiết bị ngắt, không giữ bộ nhớ (hạn mức ở NFR8.x của U1). | Test SSE với nhiều người nghe; kiểm số kênh sau khi đóng |
| NFR8.27 | Dữ liệu mẫu phóng to của `demo` và `load-demo` thêm kịch bản checkout: phiên chưa có đơn (tổng 0), phiên mọi món Served, phiên có Take away cộng Cancel, phiên có yêu cầu hủy chờ lúc checkout, và món Take away được bếp làm tiếp sau khi phiên đóng; dữ liệu tổng hợp, không lỗi ràng buộc, chạy lại không nhân đôi. | Chạy `bun run demo` và `load-demo` hai lần |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy. Không tăng bộ nhớ theo số lần checkout đã làm ngoài một dòng `checkout_record` mỗi phiên (kèm `itemDecisions` nhỏ hơn 20 KB cho phiên lớn nhất).
