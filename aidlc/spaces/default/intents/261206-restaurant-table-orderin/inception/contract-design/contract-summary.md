# Hợp đồng kết nối cho MVP

Cơ sở: [phần việc](../units-generation/unit-of-work.md), [phụ thuộc](../units-generation/unit-of-work-dependency.md), [thành phần](../domain-design/components.md), [yêu cầu](../requirements-analysis/requirements.md) và [quyết định kết nối](./contract-design-questions.md). Web và API là hai app trong Turborepo dùng Bun. MVP tập trung local; HTTPS và tên miền được đưa vào backlog. Hợp đồng dưới đây là đề xuất để duyệt, chưa phải API đã triển khai.

## Danh sách ranh giới

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 mở rộng bởi U2–U5 | Web khách và nhân viên | HTTP JSON nội bộ ứng dụng | API |
| C2 | U1 mở rộng bởi U3–U4 | Web bếp và khách có quyền | SSE và tải lại trạng thái HTTP | API |
| C3 | U1 | U2, U3, U4, U5 | Shared schema và giao diện nội bộ | Nhóm sở hữu web/API |
| C4 | U2 | U3, U4, U5 | Shared schema về phiên và quyền | API |
| C5 | U3 | U4, U5 | Shared schema về đơn và từng suất | API |
| C6 | U4 | U5 | Shared schema về checkout | API |

Các cạnh phụ thuộc được bao phủ: U2→U1, U3→U1/U2, U4→U1/U2/U3, U5→U1/U2/U3/U4. Các đơn vị là lát cắt bổ sung trong cùng hai app, không suy diễn mỗi cạnh là một API mạng riêng.

## C1 — HTTP của ứng dụng

Bản mô tả OpenAPI dưới đây xác định đường dẫn, quyền và lỗi chính. Schema chi tiết còn được mở rộng trong Functional Design. API chạy local trước, đường dẫn có tiền tố `/api/v1`. Quyền khách được trao đổi từ QR; cookie phiên cùng nguồn là phương án đề xuất, cần kiểm chứng trên web/API khi chọn cấu hình local.

```yaml
openapi: 3.1.0
info:
  title: Restaurant Demo API
  version: 1.0.0
servers:
  - url: /api/v1
paths:
  /sessions:
    post:
      operationId: openSession
      summary: Quản lý mở phiên trên bàn
      responses:
        '201': { description: Phiên đã mở }
        '403': { description: Không đủ quyền }
        '409': { description: Nhãn phiên xung đột }
  /sessions/{sessionId}/qr:
    parameters:
      - { name: sessionId, in: path, required: true, schema: { type: string } }
    post:
      operationId: issueQr
      summary: Nhân viên có quyền tạo QR cho phiên
      responses:
        '201': { description: QR có hạn 30 phút }
        '403': { description: Không đủ quyền }
        '409': { description: Phiên không cho cấp quyền }
  /guest-grants:
    post:
      operationId: redeemQr
      summary: Đổi QR còn hạn lấy quyền khách của phiên
      responses:
        '200': { description: Quyền được cấp }
        '401': { description: Mã không hợp lệ hoặc hết hạn }
        '409': { description: Phiên không cho đặt }
  /menu:
    get:
      operationId: listMenu
      responses:
        '200': { description: Danh sách món và khả năng đặt }
        '401': { description: Chưa được xác thực }
  /orders:
    post:
      operationId: submitOrder
      summary: Khách hoặc phục vụ có quyền xác nhận đơn
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      responses:
        '201': { description: Đơn đã lưu một lần }
        '401': { description: Chưa có quyền hợp lệ }
        '403': { description: Không đủ quyền trên phiên }
        '409': { description: Phiên bị khóa hoặc món không còn đặt được }
        '422': { description: Dữ liệu không hợp lệ }
    get:
      operationId: listOrders
      responses:
        '200': { description: Đơn được phép xem, lọc theo quyền }
        '401': { description: Chưa được xác thực }
  /orders/{orderId}/items/{itemId}/status:
    parameters:
      - { name: orderId, in: path, required: true, schema: { type: string } }
      - { name: itemId, in: path, required: true, schema: { type: string } }
    patch:
      operationId: updateItemStatus
      responses:
        '200': { description: Đã cập nhật trạng thái từng suất }
        '403': { description: Không đủ quyền }
        '409': { description: Chuyển trạng thái không hợp lệ }
  /sessions/{sessionId}/checkout:
    parameters:
      - { name: sessionId, in: path, required: true, schema: { type: string } }
    post:
      operationId: beginCheckout
      responses:
        '200': { description: Phiên khóa đặt món và trả về thông tin tổng kết }
        '403': { description: Không đủ quyền }
        '409': { description: Phiên đã khóa hoặc đóng }
    delete:
      operationId: cancelCheckout
      responses:
        '200': { description: Hủy checkout và khôi phục quyền đã cấp }
        '403': { description: Không đủ quyền }
    patch:
      operationId: approveCheckout
      responses:
        '200': { description: Lưu quyết định từng suất và hoàn tất checkout }
        '403': { description: Không đủ quyền }
        '409': { description: Dữ liệu đã đổi hoặc điều kiện duyệt chưa đạt }
```

Quản lý bật/tắt món và cập nhật nhận diện quán cần endpoint trong hợp đồng chi tiết. Khách không được đọc đơn hoặc nhận sự kiện của phiên khác. Nhân viên bị kiểm tra quyền ở máy chủ cho từng thao tác. Thiết kế mã lỗi, cơ chế cookie, dữ liệu yêu cầu/phản hồi, đồng thời và chống giả mạo yêu cầu cần được đặc tả trước khi xây.

## C2 — SSE và phục hồi

```yaml
asyncapi: 3.0.0
info:
  title: Restaurant order notifications
  version: 1.0.0
channels:
  kitchenEvents:
    address: /api/v1/events/kitchen
    messages:
      orderChanged:
        payload:
          type: object
          required: [eventId, revision, orderId, sessionId]
          properties:
            eventId: { type: string }
            revision: { type: integer }
            orderId: { type: string }
            sessionId: { type: string }
  sessionEvents:
    address: /api/v1/events/sessions/{sessionId}
    messages:
      orderChanged:
        payload:
          type: object
          required: [eventId, revision, orderId, sessionId]
          properties:
            eventId: { type: string }
            revision: { type: integer }
            orderId: { type: string }
            sessionId: { type: string }
operations:
  receiveKitchen:
    action: receive
    channel: { $ref: '#/channels/kitchenEvents' }
  receiveSession:
    action: receive
    channel: { $ref: '#/channels/sessionEvents' }
```

SSE chỉ là thông báo, dữ liệu đã lưu là nguồn xác thực. Bếp được cấp quyền xem hàng đợi, khách chỉ nhận sự kiện của phiên được cấp quyền. Khi kết nối lại, web lấy snapshot qua HTTP và khử trùng theo định danh/phiên bản. Khi phát thất bại trong lúc kết nối vẫn còn, cần cơ chế phát hiện hoặc đồng bộ định kỳ được chốt và kiểm thử trước triển khai. Không đưa token QR vào payload hoặc log.

## C3–C6 — Dữ liệu chia sẻ

```yaml
schema: restaurant-shared-contract
version: 1
owners:
  C3: U1
  C4: U2
  C5: U3
  C6: U4
types:
  SessionRef:
    required: [sessionId, tableId, label, status]
    fields: [sessionId, tableId, label, status]
  OrderRef:
    required: [orderId, sessionId, items, revision]
    fields: [orderId, sessionId, items, revision]
  ItemPortion:
    required: [portionId, menuItemId, status]
    fields: [portionId, menuItemId, status, checkoutDisposition]
  CheckoutRef:
    required: [checkoutId, sessionId, status]
    fields: [checkoutId, sessionId, status, decisions]
```

Một suất có định danh và trạng thái riêng để hai suất cùng món có thể được phục vụ hoặc xử lý khác nhau. Việc xác nhận đơn và bắt đầu checkout của cùng phiên phải được điều phối trong một ranh giới ghi nguyên tử, kể cả khi gửi lại. Món chọn chờ vẫn do bếp xử lý sau checkout; món dừng chế biến được loại khỏi tổng và báo bếp. Không suy đoán cách xử lý món mang về, giá và điều kiện duyệt khi chúng chưa chốt.

## Quyền sở hữu và thay đổi

- API sở hữu C1 và C2. Các schema C3–C6 được duy trì trong monorepo và chủ sở hữu tương ứng chịu trách nhiệm với phần mình cung cấp.
- Web và API thống nhất thay đổi phá vỡ hợp đồng trước khi áp dụng. Trường bổ sung là tùy chọn, bên nhận bỏ qua trường lạ. Không tự động thử lại thao tác tạo đơn nếu chưa dùng cùng idempotency key.
- Timeout, retry có giới hạn, đối chiếu trạng thái, định dạng lỗi nhất quán và mã phiên bản cụ thể cần được kiểm chứng tại thiết kế chức năng.

## Backlog AI và vector

Google ADK dự kiến điều phối AI tư vấn, ưu tiên DeepSeek và fallback Google AI Studio. RAG và tạo embedding không thuộc đường đi đặt món MVP. Thiết kế dữ liệu chuẩn bị khả năng lưu vector, nhưng chưa chốt loại, kích thước, mô hình embedding hoặc cách truy vấn. Khả năng tích hợp ADK với từng provider và runtime cần được kiểm chứng trước khi xây phần AI.

## Các điểm cần chốt

| Contract | Question | Blocks |
|---|---|---|
| C1 | Schema request/response đầy đủ, đăng nhập nhân viên, cookie, CSRF, lỗi và timeout cụ thể | U1–U5 |
| C1/C3 | Giao dịch khóa phiên và ghi đơn, idempotency và quy tắc cùng mã khác payload | U1, U4 |
| C2 | Phát hiện bỏ sót khi kết nối SSE còn sống, cursor/snapshot và tần suất đồng bộ | U1, U3 |
| C5/C6 | Xử lý mang về, số lượng từng suất, điều kiện duyệt và số tiền sau điều chỉnh | U4 |
| Dữ liệu | Vị trí field lưu vector, cách đánh dấu model/kích thước và migration khi bắt đầu RAG | Thiết kế dữ liệu; AI trong backlog |
| Môi trường | Nền tảng CI, tên miền và HTTPS; phiên bản Bun, web và API đã kiểm thử | Chạy thử local và triển khai về sau |
