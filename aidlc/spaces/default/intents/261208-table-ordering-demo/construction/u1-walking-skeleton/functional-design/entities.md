# Entities — U1 `u1-walking-skeleton`

Mô hình dữ liệu mà U1 tạo ra. Mỗi thực thể thuộc đúng một khối, theo `components.md`. Phạm vi U1 lấy từ `unit-of-work.md`; thuộc tính và ràng buộc lấy từ `requirements.md`. Unit sau chỉ được **thêm** thuộc tính tùy chọn.

Quy ước kiểu:
- `id` là chuỗi ULID;
- `money` là số nguyên VND ≥ 0 (NFR13);
- `instant` là thời điểm UTC;
- `hash` là băm một chiều.

```yaml
entities:
  - name: StaffAccount
    owner: StaffAccess
    description: Tài khoản nhân viên.
    attributes:
      - { name: staffAccountId, type: id, required: true, unique: true }
      - { name: username, type: string, required: true, unique: true, min: 3, max: 40, constraints: "chữ thường, số, dấu chấm, gạch dưới" }
      - { name: displayName, type: string, required: true, max: 60 }
      - { name: passwordHash, type: hash, required: true, constraints: "băm có salt (NFR6); không bao giờ trả ra ngoài" }
      - { name: role, type: enum, required: true, allowed: [SuperAdmin, Manager, Waiter, Kitchen] }
      - { name: status, type: enum, required: true, allowed: [active, locked], default: active }
      - { name: isOwner, type: boolean, required: true, default: false, constraints: "true chỉ ở SuperAdmin nạp sẵn" }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "Đúng một tài khoản có isOwner = true"

  - name: StaffSession
    owner: StaffAccess
    description: Phiên đăng nhập của nhân viên (cookie staff_session).
    attributes:
      - { name: staffSessionId, type: id, required: true, unique: true }
      - { name: tokenHash, type: hash, required: true, unique: true }
      - { name: staffAccountId, type: id, required: true, references: StaffAccount }
      - { name: createdAt, type: instant, required: true }
      - { name: expiresAt, type: instant, required: true, constraints: "createdAt + 12 giờ, không gia hạn" }
      - { name: revokedAt, type: instant, required: false }

  - name: ShopSettings
    owner: ShopProfile
    description: Thông tin quán; U1 chỉ đọc bản ghi mẫu, U2 cho sửa.
    attributes:
      - { name: shopSettingsId, type: id, required: true, unique: true }
      - { name: name, type: string, required: true, default: "My Restaurant", max: 80 }
      - { name: logoPath, type: string, required: false }
      - { name: phone, type: string, required: false }
      - { name: address, type: string, required: false }
      - { name: primaryColor, type: string, required: true, constraints: "#RRGGBB" }
    constraints:
      - "Đúng một bản ghi"

  - name: DiningTable
    owner: FloorPlan
    attributes:
      - { name: tableId, type: id, required: true, unique: true }
      - { name: name, type: string, required: true, max: 20, constraints: "duy nhất trong các bàn chưa lưu trữ" }
      - { name: seats, type: integer, required: false, min: 1 }
      - { name: area, type: string, required: false }
      - { name: archived, type: boolean, required: true, default: false }
      - { name: openSessionCount, type: integer, required: true, default: 0, min: 0 }
      - { name: hasSessionHistory, type: boolean, required: true, default: false }

  - name: Category
    owner: MenuCatalog
    attributes:
      - { name: categoryId, type: id, required: true, unique: true }
      - { name: name, type: string, required: true, max: 40 }
      - { name: sortOrder, type: integer, required: true }
      - { name: archived, type: boolean, required: true, default: false }

  - name: Dish
    owner: MenuCatalog
    description: U1 tạo đủ cột; chỉ đọc và đánh dấu everOrdered. U3 thêm thao tác sửa.
    attributes:
      - { name: dishId, type: id, required: true, unique: true }
      - { name: categoryId, type: id, required: true, references: Category }
      - { name: name, type: string, required: true, max: 80, constraints: "dữ liệu mẫu: tên có dấu kèm tên tiếng Anh (Q3)" }
      - { name: description, type: string, required: false, max: 500 }
      - { name: sellingPrice, type: money, required: true }
      - { name: originalPrice, type: money, required: false }
      - { name: discountPct, type: integer, required: false, min: 0, max: 90 }
      - { name: kcal, type: integer, required: false, min: 0 }
      - { name: bestPick, type: boolean, required: true, default: false }
      - { name: imagePath, type: string, required: false }
      - { name: hidden, type: boolean, required: true, default: false }
      - { name: soldOut, type: boolean, required: true, default: false }
      - { name: archived, type: boolean, required: true, default: false }
      - { name: everOrdered, type: boolean, required: true, default: false }
      - { name: ingredientIds, type: "list<id>", required: true, default: [] }
      - { name: embedding, type: "list<number>", required: false, constraints: "để trống (FR12.3)" }

  - name: Ingredient
    owner: MenuCatalog
    attributes:
      - { name: ingredientId, type: id, required: true, unique: true }
      - { name: name, type: string, required: true, max: 40, unique: true }
      - { name: unit, type: string, required: false }

  - name: TableSession
    owner: TableSessions
    attributes:
      - { name: sessionId, type: id, required: true, unique: true }
      - { name: tableId, type: id, required: true, references: DiningTable }
      - { name: tableNameSnapshot, type: string, required: true }
      - { name: label, type: string, required: true, constraints: "tableNameSnapshot + '-' + chữ (A…Z, AA…)" }
      - { name: status, type: enum, required: true, allowed: [open, closed], default: open }
      - { name: openedAt, type: instant, required: true }
      - { name: openedBy, type: id, required: true, references: StaffAccount }
      - { name: closedAt, type: instant, required: false }
    constraints:
      - "label duy nhất trong các phiên open của cùng tableId"

  - name: JoinCode
    owner: TableSessions
    attributes:
      - { name: joinCodeId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, references: TableSession }
      - { name: tokenHash, type: hash, required: true, unique: true, constraints: "token thô ≥ 128 bit ngẫu nhiên, chỉ nằm trong URL" }
      - { name: createdByKind, type: enum, required: true, allowed: [staff, device] }
      - { name: createdById, type: id, required: true }
      - { name: createdAt, type: instant, required: true }
      - { name: expiresAt, type: instant, required: true, constraints: "createdAt + 15 phút" }
      - { name: usedAt, type: instant, required: false }
      - { name: usedByDeviceId, type: id, required: false, references: GuestDevice }
      - { name: invalidatedAt, type: instant, required: false, constraints: "đặt khi phiên đóng" }

  - name: GuestDevice
    owner: TableSessions
    attributes:
      - { name: guestDeviceId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, references: TableSession }
      - { name: deviceTokenHash, type: hash, required: true, unique: true }
      - { name: joinedAt, type: instant, required: true }
      - { name: lastSeenAt, type: instant, required: true }
      - { name: leftAt, type: instant, required: false, constraints: "đặt khi thiết bị chuyển sang phiên khác (BR3.7)" }

  - name: Cart
    owner: SharedCart
    attributes:
      - { name: cartId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, unique: true, references: TableSession }
      - { name: version, type: integer, required: true, default: 0, constraints: "tăng mỗi thay đổi; U4 dùng để từ chối gửi" }
      - { name: updatedAt, type: instant, required: true }

  - name: CartLine
    owner: SharedCart
    attributes:
      - { name: cartLineId, type: id, required: true, unique: true }
      - { name: cartId, type: id, required: true, references: Cart }
      - { name: dishId, type: id, required: true, references: Dish }
      - { name: quantity, type: integer, required: true, min: 1, max: 20 }
      - { name: note, type: string, required: false, max: 200 }
      - { name: addedByKind, type: enum, required: true, allowed: [device, staff] }
      - { name: addedById, type: id, required: true }
      - { name: updatedAt, type: instant, required: true }

  - name: Order
    owner: Ordering
    attributes:
      - { name: orderId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, references: TableSession }
      - { name: idempotencyKey, type: string, required: true, constraints: "duy nhất theo (sessionId, idempotencyKey)" }
      - { name: placedByKind, type: enum, required: true, allowed: [device, staff] }
      - { name: placedById, type: id, required: true }
      - { name: placedByName, type: string, required: true, constraints: "'guest' hoặc displayName nhân viên" }
      - { name: createdAt, type: instant, required: true }

  - name: OrderItem
    owner: Ordering
    attributes:
      - { name: orderItemId, type: id, required: true, unique: true }
      - { name: orderId, type: id, required: true, references: Order }
      - { name: dishId, type: id, required: true, references: Dish }
      - { name: dishNameSnapshot, type: string, required: true }
      - { name: unitPrice, type: money, required: true, constraints: "chốt lúc gửi (FR4.6)" }
      - { name: quantity, type: integer, required: true, min: 1, max: 20 }
      - { name: note, type: string, required: false, max: 200 }

  - name: ItemProgress
    owner: KitchenWorkflow
    attributes:
      - { name: orderItemId, type: id, required: true, unique: true, references: OrderItem }
      - { name: status, type: enum, required: true, allowed: [New, Cooking, Ready, Served, Cancelled], default: New }
      - { name: version, type: integer, required: true, default: 1 }
      - { name: remakeCount, type: integer, required: true, default: 0, constraints: "U5" }
      - { name: takeAway, type: boolean, required: true, default: false, constraints: "U6" }
      - { name: cancelRequested, type: boolean, required: true, default: false, constraints: "U4, U5" }
      - { name: sessionId, type: id, required: true }
      - { name: ticketLabel, type: string, required: true }
      - { name: dishName, type: string, required: true }
      - { name: quantity, type: integer, required: true }
      - { name: note, type: string, required: false }
      - { name: placedByLabel, type: string, required: true }
      - { name: orderedAt, type: instant, required: true }
      - { name: statusChangedAt, type: instant, required: true }

  - name: CancelRequest
    owner: KitchenWorkflow
    description: U1 tạo lược đồ; U4 ghi, U5 quyết định (C12).
    attributes:
      - { name: cancelRequestId, type: id, required: true, unique: true }
      - { name: orderItemId, type: id, required: true, references: OrderItem }
      - { name: requestedByKind, type: enum, required: true, allowed: [device, staff] }
      - { name: requestedById, type: id, required: true }
      - { name: requestedAt, type: instant, required: true }
      - { name: decision, type: enum, required: false, allowed: [approved, rejected, expired, superseded] }
      - { name: decidedBy, type: id, required: false }
      - { name: decidedAt, type: instant, required: false }
    constraints:
      - "Tối đa một CancelRequest có decision rỗng cho mỗi orderItemId"

  - name: CheckoutRecord
    owner: Checkout
    attributes:
      - { name: checkoutId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, unique: true, references: TableSession }
      - { name: total, type: money, required: true }
      - { name: paymentMethod, type: enum, required: true, allowed: ["Cash at counter"] }
      - { name: checkedOutAt, type: instant, required: true }
      - { name: checkedOutBy, type: id, required: true, references: StaffAccount }
      - { name: itemDecisions, type: "list<object>", required: true, default: [], constraints: "U6" }

  - name: IdempotencyRecord
    owner: ApiLayer
    description: Bảng kỹ thuật, không phải dữ liệu nghiệp vụ (contract-summary, mục Idempotency).
    attributes:
      - { name: actorKind, type: enum, required: true, allowed: [staff, device, joinCode] }
      - { name: actorId, type: string, required: true }
      - { name: method, type: string, required: true }
      - { name: routeTemplate, type: string, required: true }
      - { name: key, type: string, required: true }
      - { name: requestHash, type: hash, required: true }
      - { name: status, type: integer, required: true }
      - { name: responseBody, type: json, required: true }
      - { name: guestDeviceId, type: id, required: false, constraints: "chỉ cho POST /join/{code}" }
      - { name: createdAt, type: instant, required: true }
    constraints:
      - "Khóa chính (actorKind, actorId, method, routeTemplate, key); xóa sau 24 giờ"

relationships:
  - { from: StaffSession, to: StaffAccount, cardinality: "N:1" }
  - { from: Dish, to: Category, cardinality: "N:1" }
  - { from: Dish, to: Ingredient, cardinality: "N:M" }
  - { from: TableSession, to: DiningTable, cardinality: "N:1" }
  - { from: JoinCode, to: TableSession, cardinality: "N:1" }
  - { from: GuestDevice, to: TableSession, cardinality: "N:1" }
  - { from: Cart, to: TableSession, cardinality: "1:1" }
  - { from: CartLine, to: Cart, cardinality: "N:1" }
  - { from: Order, to: TableSession, cardinality: "N:1" }
  - { from: OrderItem, to: Order, cardinality: "N:1" }
  - { from: ItemProgress, to: OrderItem, cardinality: "1:1" }
  - { from: CancelRequest, to: OrderItem, cardinality: "N:1" }
  - { from: CheckoutRecord, to: TableSession, cardinality: "0..1:1" }
```

## Tóm tắt

- 17 thực thể nghiệp vụ của 8 khối, cộng một bảng kỹ thuật `IdempotencyRecord` của ApiLayer.
- U1 tạo đủ cột cho các thực thể Unit sau sẽ dùng (Dish đủ trường, `CancelRequest`, `takeAway`, `remakeCount`) để các Unit sau chỉ thêm hành vi, không cần đổi lược đồ.
- Token thô (cookie nhân viên, cookie thiết bị, mã QR) không bao giờ lưu; chỉ lưu băm.
- `GuestDevice.leftAt` là thuộc tính mới so với `components.md`, sinh ra từ quyết định Q1 (đổi phiên có hỏi khách).
