# Thiết kế chức năng U1

Nguồn: [câu chuyện](../../../inception/user-stories/stories.md) US1.1, US1.2, US2.1, US2.2, US3.1, US5.2; [hợp đồng](../../../inception/contract-design/contract-summary.md). U1 kiểm chứng một phiên; các tiêu chí giao U2–U5 trong truy vết không được tuyên bố hoàn thành bởi U1.

## Mô hình liên kết

```mermaid
erDiagram
    Table ||--o{ ServiceSession : has
    ServiceSession ||--o{ QrCredential : issues
    ServiceSession ||--o{ GuestGrant : grants
    ServiceSession ||--o{ Order : contains
    Order ||--|{ OrderItem : contains
    MenuItem ||--o{ OrderItem : references
    Order ||--o| Submission : identifies
```

Diễn giải: bàn chứa phiên; phiên chứa mã, quyền và đơn; mỗi đơn có các dòng tham chiếu món. Submission gắn đơn với khóa gửi lại.

## Luồng và trạng thái

1. Quản lý xác thực bằng tài khoản mẫu, chọn bàn, mở phiên và tạo QR. Server phát mã bí mật ngẫu nhiên, lưu bản băm cùng thời điểm hết hạn; sau 30 phút không cấp quyền mới.
2. Khách mở liên kết, đổi mã lấy quyền phiên bằng cookie cùng nguồn HttpOnly, SameSite phù hợp local. Chỉ server quyết định phiên được phép. Trả lỗi cho mã sai hoặc hết hạn và không log mã.
3. Khách xem menu, thêm số lượng nguyên dương, xem lại mã phiên và giỏ; giao diện có nhãn, thao tác bàn phím và báo lỗi bằng chữ.
4. Khách xác nhận với khóa duy nhất cho thao tác. Server kiểm tra quyền và phiên, xác thực món, ghi đơn, dòng và khóa trong một giao dịch. Không công bố sự kiện hoặc trả thành công nếu ghi thất bại. Cùng khóa/nội dung trả cùng đơn; cùng khóa/nội dung khác trả xung đột. Kết quả không rõ: tra cứu theo khóa, giữ giỏ khi chưa có đơn và cho thử lại cùng khóa.
5. Bếp xác thực và mở danh sách đơn theo thời gian, gồm mã phiên, món, số lượng và trạng thái mới nhận. Khi có thay đổi, SSE báo định danh và phiên bản; bếp tải dữ liệu có quyền. Khi mở, nối lại và định kỳ 10 giây, tải snapshot, thay danh sách theo định danh để tránh mất hoặc trùng thẻ. Mất mạng hiển thị đang kết nối lại.
6. U1 chỉ dùng phiên `open` và món `received`; `checkout`, `closed` và các chuyển trạng thái món sẽ do U3/U4 thiết kế và xây dựng, không giả lập là đã hoàn thành.

Đăng nhập chuẩn hóa tên bằng trim và chữ thường, tìm duy nhất theo username rồi kiểm tra mật khẩu với bản băm; tên không tồn tại và mật khẩu sai đều trả cùng lỗi 401. Bộ dữ liệu mẫu cung cấp tài khoản quản lý và bếp riêng. Giao diện quản lý lấy bàn mẫu từ danh sách bàn API và hiển thị nhãn; ID được dùng khi mở phiên.

Địa chỉ gốc web được cấu hình cho local, dùng địa chỉ IP hoặc hostname máy chủ truy cập được từ điện thoại trong cùng mạng, bao gồm cổng; API ghép đường dẫn và token vào địa chỉ cấu hình, không suy diễn localhost từ máy khách hay header không đáng tin cậy. Kiểm tra điện thoại mở được địa chỉ trước khi quét QR; localhost chỉ phù hợp khi quét trên cùng máy.

## Hợp đồng U1

Các đường dẫn dưới tiền tố `/api/v1`; mọi dữ liệu vào đều kiểm tra ở server. Lỗi có `code` và `message`, không chứa bí mật.

| Thao tác | Đầu vào | Kết quả và lỗi |
|---|---|---|
| Đăng nhập nhân viên | Tên tài khoản và mật khẩu mẫu | Cookie phiên; 401 nếu sai |
| GET /tables | Cookie quản lý | 200 danh sách id và nhãn bàn mẫu; 401/403 |
| POST /sessions | tableId, label | 201 id/label/status; 403 thiếu quyền |
| POST /sessions/{id}/qr | Không có body | 201 liên kết QR và expiresAt; 403/409 |
| POST /guest-grants | QR token | 200 sessionId/label, cookie quyền; 401/409 |
| GET /menu | Cookie quyền | 200 danh sách id/tên/giá/available; 401 |
| POST /orders | Idempotency-Key, sessionId, items gồm menuItemId/quantity | 201 orderId và món đã lưu; 401/403/409/422; lặp cùng nội dung trả cùng đơn |
| GET /orders?submissionKey=... | Cookie và khóa thao tác | Đơn đã ghi trong phiên hoặc 404; không lộ phiên khác |
| GET /orders | Cookie bếp | Snapshot thẻ đơn theo createdAt rồi id; 401/403 |
| GET /events/kitchen | Cookie bếp | SSE thông báo eventId/revision/orderId/sessionId; 401/403 |

Yêu cầu thay đổi dùng bảo vệ CSRF cùng kiểm tra Origin; cookie khách và nhân viên tách biệt, không cho cookie nhân viên thay quyền khách theo phiên. Khóa chống trùng giới hạn theo phiên và lưu cùng dữ liệu demo; không ghi khóa nhạy cảm hoặc token vào log.

## Quy tắc dẫn xuất

BR1.1–BR1.3: quyền và phiên; BR2.1–BR2.4: chọn món và ghi đúng một lần; BR3.1–BR3.2: bếp và đồng bộ; BR4.1–BR4.2: kiểm tra local và log. Chi tiết chuẩn nằm trong [quy tắc](./rules.md).

## Kiểm chứng U1

Chạy luồng thực: quản lý mở phiên và tạo QR → khách đổi quyền, chọn món và xác nhận → bếp thấy đơn lưu đúng phiên. Kiểm tra sai quyền, mã hết hạn, món không hợp lệ, gửi lại cùng/khác nội dung, lỗi ghi và ngắt kết nối. Lệnh kiểm chứng cụ thể được duyệt trong kế hoạch viết mã.

