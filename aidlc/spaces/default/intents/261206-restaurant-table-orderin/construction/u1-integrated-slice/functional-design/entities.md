# Mô hình dữ liệu U1

Nguồn: [unit-of-work](../../../inception/units-generation/unit-of-work.md), [requirements](../../../inception/requirements-analysis/requirements.md), [components](../../../inception/domain-design/components.md).

```yaml
entities:
  - name: StaffAccount
    description: Danh tính nhân viên mẫu thuộc Access
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: role, type: enum, allowed: [manager, kitchen], required: true }
      - { name: username, type: string, required: true, unique: true }
      - { name: credentialHash, type: string, required: true }
    constraints: [Tên đăng nhập được trim và chuẩn hóa chữ thường trước khi lưu và tra cứu; không lưu mật khẩu dạng rõ]
    relationships: []
  - name: Table
    description: Bàn vật lý mẫu thuộc Venue
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: label, type: string, required: true, unique: true }
    constraints: []
    relationships: [Một bàn có nhiều phiên theo thời gian]
  - name: ServiceSession
    description: Phiên thuộc Sessions
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: tableId, type: identifier, required: true, references: Table.id }
      - { name: label, type: string, required: true }
      - { name: status, type: enum, required: true, allowed: [open, checkout, closed] }
    constraints: [U1 tạo một phiên đang mở cho ca kiểm chứng]
    relationships: [Mỗi phiên thuộc một bàn; một phiên có nhiều quyền khách và đơn]
  - name: QrCredential
    description: Mã đổi quyền phiên thuộc Sessions
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: sessionId, type: identifier, required: true, references: ServiceSession.id }
      - { name: tokenHash, type: string, required: true, unique: true }
      - { name: expiresAt, type: instant, required: true }
    constraints: [Token ngẫu nhiên không ghi log; hết hạn sau 30 phút]
    relationships: [Mỗi mã thuộc một phiên]
  - name: GuestGrant
    description: Quyền khách thuộc Sessions
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: sessionId, type: identifier, required: true, references: ServiceSession.id }
      - { name: tokenHash, type: string, required: true, unique: true }
      - { name: status, type: enum, required: true, allowed: [active, suspended, revoked] }
    constraints: [Không chứa dữ liệu cá nhân]
    relationships: [Mỗi quyền gắn một phiên]
  - name: MenuItem
    description: Món mẫu thuộc Menu
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: name, type: string, required: true }
      - { name: price, type: integer, required: true, min: 0 }
      - { name: available, type: boolean, required: true }
    constraints: [Giá tính theo đơn vị tiền nguyên]
    relationships: [Một món có thể xuất hiện trong nhiều dòng đơn]
  - name: Order
    description: Đơn đã xác nhận thuộc Orders
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: sessionId, type: identifier, required: true, references: ServiceSession.id }
      - { name: createdAt, type: instant, required: true }
      - { name: revision, type: integer, required: true, min: 1 }
    constraints: [Mỗi đơn có ít nhất một dòng]
    relationships: [Một đơn thuộc một phiên và có nhiều dòng]
  - name: OrderItem
    description: Dòng món đã xác nhận thuộc Orders
    attributes:
      - { name: id, type: identifier, required: true, unique: true }
      - { name: orderId, type: identifier, required: true, references: Order.id }
      - { name: menuItemId, type: identifier, required: true, references: MenuItem.id }
      - { name: quantity, type: integer, required: true, min: 1 }
      - { name: priceSnapshot, type: integer, required: true, min: 0 }
      - { name: status, type: enum, required: true, allowed: [received] }
    constraints: [Giữ giá tại thời điểm xác nhận]
    relationships: [Mỗi dòng thuộc một đơn và tham chiếu một món]
  - name: Submission
    description: Kết quả chống gửi trùng thuộc Orders
    attributes:
      - { name: sessionId, type: identifier, required: true, references: ServiceSession.id }
      - { name: key, type: string, required: true }
      - { name: payloadHash, type: string, required: true }
      - { name: orderId, type: identifier, required: true, references: Order.id }
    constraints: [Cặp sessionId và key là duy nhất; giữ trong dữ liệu demo]
    relationships: [Mỗi kết quả trỏ đến một đơn]
```

Các thực thể trên mô tả dữ liệu tối thiểu cho một phiên và sẵn sàng mở rộng cho các lát cắt sau.

