# Functional Spec — U1 `u1-walking-skeleton`

U1 là lát cắt đầu-cuối tối thiểu: đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout. File này là nguồn chuẩn cho các luồng và máy trạng thái của U1. Dữ liệu ở `entities.md`, quy tắc ở `rules.md`.

**Story U1 thực hiện** (theo `stories.md` và `unit-of-work-story-map.md`):
- Unit chính: US1.1, US1.6, US2.1, US2.2, US3.1, US3.3, US4.1, US4.3, US6.1.
- Chỉ phần Skeleton: US3.2 (AC3.2.1), US3.4 (AC3.4.1, AC3.4.3).

## 1. Luồng

### UC1 — Nhân viên đăng nhập (US1.1)

1. Mở S1, nhập tên đăng nhập và mật khẩu, bấm Sign in.
2. Máy chủ kiểm theo BR1.1:
   - đúng: tạo StaffSession hết hạn sau 12 giờ (BR1.2), đặt cookie `staff_session`;
   - sai: hiện "Wrong username or password" và giữ ở S1.
3. Trình duyệt vào màn của vai trò (BR1.3): K1, M1, W1 (khung) hoặc A1 (khung).
4. Mỗi yêu cầu sau đó đọc lại vai trò (BR1.5) và kiểm `x-roles` (BR1.4).
5. Log out thu hồi StaffSession và quay về S1.

### UC2 — Nạp dữ liệu mẫu và đặt lại mật khẩu (US1.6)

1. Người vận hành tạo `.env` từ `.env.example`, đặt `SEED_STAFF_PASSWORD`, chạy migration rồi chạy lệnh seed.
2. Thiếu biến thì dừng trước khi ghi gì (BR2.2).
3. Upsert theo khóa tự nhiên (BR2.1). Chạy lại không tạo trùng và không đổi mật khẩu đã có.
4. Lệnh `reset-password <username>` đặt mật khẩu mới và thu hồi các phiên đăng nhập của tài khoản (BR2.3).

### UC3 — Mở phiên và hiện QR (US2.1)

1. Manager ở M1 bấm "+ Session" trên Table 1 (BR3.1).
2. Trong một tx, máy chủ:
   - tạo TableSession, đặt nhãn theo BR3.2 (1-A, rồi 1-B…);
   - cập nhật bộ đếm bàn;
   - tạo Cart rỗng;
   - tạo JoinCode đầu tiên (BR3.3);
   - đăng ký `session.opened`.
3. M2 hiện QR toàn màn hình, kèm nhãn phiên và đếm ngược 15:00 (BR3.8).
4. Mã hết hạn thì QR mờ, hiện "Expired" và "New QR"; bấm "New QR" tạo mã mới mà không vô hiệu mã cũ chưa dùng.

### UC4 — Khách vào phiên (US2.2)

1. Khách quét QR và mở `/join/{code}`. Trang "Start ordering" hiện tên quán và nhãn phiên; mở trang **không** dùng mã (BR3.4).
2. Trình duyệt xét cookie `guest_device`:
   - thiết bị đang ở **cùng** phiên: vào thẳng menu (việc nhận lại chi tiết thuộc U4);
   - thiết bị đang ở **phiên mở khác**: hỏi "Leave session 1-A and join 1-B?" (BR3.7);
   - không có cookie, hoặc phiên cũ đã đóng: hiện nút "Start ordering".
3. Khách bấm "Start ordering", hoặc đồng ý chuyển phiên. Trình duyệt gửi `POST /join/{code}` kèm `Idempotency-Key`, và `leaveCurrent=true` nếu đổi phiên.
4. Máy chủ dùng mã có điều kiện (BR3.3, BR3.4):
   - thành công: tạo GuestDevice, đặt cookie, trả `{ sessionId, label }`, chuyển C1;
   - mã đã dùng, hết hạn hoặc bị vô hiệu: C6 "This QR code is not valid".
5. Tải lại trang hoặc mở lại điện thoại thì vẫn ở trong phiên (BR3.5).

### UC5 — Xem menu và thêm vào giỏ chung (US3.1, AC3.2.1)

1. C1 tải `/menu`: món đang bán theo nhóm, có ảnh hoặc chữ cái đầu, tên, mô tả, giá (BR4.1).
2. C2: chọn số lượng 1–20 và ghi chú ≤ 200 ký tự (BR4.2), rồi bấm "Add to cart".
3. Máy chủ thêm dòng giỏ, tăng version, phát `cart.changed` lên kênh `session:<id>` (BR4.3).
4. Mọi thiết bị của phiên cập nhật giỏ trong ≤ 2 giây (BR7.5). Giỏ của 1-B không đổi.

### UC6 — Gửi đơn (US3.3)

1. C3: bấm Send. Hộp xác nhận hiện "Send 3 items to the kitchen?"; bấm Confirm.
2. Trình duyệt gửi `POST /orders` kèm `Idempotency-Key` và `cartVersion`. Ở U1, máy chủ chưa từ chối khi version khác (đó là việc của U4).
3. Trong một tx (BR5.1, BR5.2), máy chủ:
   - tạo Order và các OrderItem với giá chốt;
   - gọi `registerItems` để mọi món ở trạng thái New;
   - gọi `markEverOrdered`;
   - làm trống giỏ.
4. Sau commit phát `order.placed` (kênh session và kitchen) và `cart.changed`.
5. Bấm hai lần hoặc gửi lại cùng khóa thì vẫn chỉ một đơn (BR9.1).
6. Phiên đã đóng thì trả `SESSION_CLOSED` và thiết bị chuyển C6 (BR5.4, BR7.6).

### UC7 — Bếp xử lý món (US4.1)

1. K1 có bốn cột New, Cooking, Ready, Served. Thẻ đơn nằm ở cột của trạng thái thấp nhất trong các món chưa hủy (BR6.3). Cột Served chỉ gồm đơn trong ngày theo giờ Việt Nam (BR6.4).
2. Thẻ ghi:
   - nhãn phiên;
   - giờ đặt;
   - "by guest", hoặc tên nhân viên nếu đặt hộ (U5);
   - từng món kèm số lượng, ghi chú, và nút chuyển sang trạng thái kế tiếp.
3. Kitchen bấm nút trên một món. Trình duyệt gửi `advance` kèm `expectedStatus`, `version` và `Idempotency-Key`.
4. Máy chủ áp dụng theo BR6.1 và BR6.2:
   - thành công: phát `item.changed` lên kênh kitchen, staff và session;
   - tranh chấp: trả `STATUS_CONFLICT` kèm trạng thái hiện tại, và K1 cập nhật lại.
5. Manager và SuperAdmin thấy K1 chỉ đọc (BR6.5).

### UC8 — Khách theo dõi và hủy món New (AC3.4.1, AC3.4.3)

1. C4 (History) hiện từng món kèm trạng thái, xếp theo BR5.3, cùng tổng tạm tính không tính món hủy.
2. Món New có nút Cancel. Khách bấm rồi xác nhận; trình duyệt gửi `cancelItem` kèm `expectedStatus=New` và `version` (BR6.6).
3. Thành công thì món ghi "Cancelled", biến khỏi K1 và không tính vào tổng. Nếu bếp đã chuyển sang Cooking trước, khách thấy "This item is already Cooking" (BR6.2).

### UC9 — Mất kết nối và nối lại (US4.3)

1. Luồng SSE đứt, hoặc không nhận heartbeat trong 30 giây: màn hiện "Reconnecting..." (BR7.4).
2. Client thử lại với độ trễ 1, 2, 4… tối đa 10 giây. Khi nối được, client mở luồng, đệm sự kiện, gọi `/realtime/snapshot` với cùng danh sách kênh, rồi hợp nhất theo seq (BR7.3).
3. Màn khớp với máy chủ trong ≤ 5 giây; không thiếu và không trùng đơn. Epoch chỉ được so khi nối lại: connecting → reload nếu epoch khác, tải lại toàn bộ rồi nối lại.

### UC10 — Checkout (US6.1)

1. Manager mở M3 cho phiên 1-A. Máy chủ trả danh sách món, tổng và fingerprint (BR8.3).
2. Nếu còn món chưa hủy chưa Served, M3 báo "Some items are not served yet" và tắt Confirm (BR8.2). U6 thay bước này bằng các lựa chọn.
3. Manager bấm Confirm; trình duyệt gửi kèm fingerprint và `Idempotency-Key`. Fingerprint khác thì trả `ORDER_CHANGED` và M3 tải lại.
4. Trong một tx (BR8.4), máy chủ:
   - ghi CheckoutRecord (tổng, "Cash at counter");
   - đóng phiên;
   - vô hiệu các mã QR;
   - giảm `openSessionCount`.
5. Sau commit phát `session.closed`. Mọi thiết bị của 1-A chuyển C6 (BR7.6); thiết bị đang mất mạng chuyển ở lần nối lại hoặc lần thao tác kế tiếp.
6. Mọi thao tác ghi sau đó của thiết bị 1-A bị từ chối 100% (BR8.5). Phiên 1-B vẫn đặt bình thường.

## 2. Máy trạng thái

### Món (ItemProgress.status), phần U1

```mermaid
stateDiagram-v2
  [*] --> New: registerItems (gửi đơn)
  New --> Cooking: advance (Kitchen)
  Cooking --> Ready: advance (Kitchen)
  Ready --> Served: advance (Kitchen, Waiter)
  New --> Cancelled: cancelItem (khách, Waiter, Manager, SuperAdmin)
  Served --> [*]
  Cancelled --> [*]
```

Bản chữ:
- New → Cooking → Ready do Kitchen.
- Ready → Served do Kitchen hoặc Waiter.
- New → Cancelled do khách của phiên, Waiter, Manager hoặc SuperAdmin.
- Mọi chuyển đổi đều kiểm `expectedStatus` và `version` (BR6.2).
- Các Unit sau thêm: lùi trạng thái và Remake (U5), yêu cầu hủy Cooking/Ready (U4 gửi, U5 duyệt), Take away/Cancel khi checkout (U6).

### Phiên (TableSession.status)

```mermaid
stateDiagram-v2
  [*] --> open: mở phiên (Manager, SuperAdmin)
  open --> closed: checkout (một transaction)
  closed --> [*]
```

Bản chữ: open → closed chỉ qua checkout. Không mở lại phiên đã đóng.

### Mã QR (JoinCode)

```mermaid
stateDiagram-v2
  [*] --> valid: tạo mã
  valid --> used: POST /join thành công (một thiết bị)
  valid --> expired: now ≥ expiresAt
  valid --> invalidated: phiên đóng
  used --> [*]
  expired --> [*]
  invalidated --> [*]
```

Bản chữ: mã hợp lệ chỉ đổi trạng thái một lần, sang một trong ba: used (một thiết bị đã dùng), expired (tới mốc 15 phút) hoặc invalidated (phiên đóng). Mở trang không làm đổi trạng thái.

### Kết nối realtime ở client

```mermaid
stateDiagram-v2
  [*] --> connecting
  connecting --> live: luồng mở + snapshot hợp nhất
  live --> reconnecting: đứt / mất heartbeat 30 giây
  reconnecting --> connecting: hết thời gian chờ
  connecting --> reload: epoch khác
  reload --> connecting
```

Bản chữ: connecting → live khi đã mở luồng và hợp nhất snapshot. live → reconnecting khi mất kết nối (banner hiện). reconnecting → connecting sau thời gian chờ. Nếu epoch khác thì tải lại toàn bộ.

## 3. Sơ đồ thực thể (suy từ `entities.md`)

```mermaid
erDiagram
  StaffAccount ||--o{ StaffSession : has
  Category ||--o{ Dish : groups
  Dish }o--o{ Ingredient : uses
  DiningTable ||--o{ TableSession : hosts
  TableSession ||--o{ JoinCode : issues
  TableSession ||--o{ GuestDevice : admits
  TableSession ||--|| Cart : owns
  Cart ||--o{ CartLine : contains
  TableSession ||--o{ Order : receives
  Order ||--o{ OrderItem : contains
  OrderItem ||--|| ItemProgress : tracks
  OrderItem ||--o{ CancelRequest : targets
  TableSession ||--o| CheckoutRecord : closes
```

## 4. Tóm tắt quy tắc (suy từ `rules.md`)

| Nhóm | Quy tắc |
|---|---|
| Đăng nhập, quyền | BR1.1–BR1.5 |
| Dữ liệu mẫu | BR2.1–BR2.4 |
| Phiên, QR | BR3.1–BR3.8 |
| Menu, giỏ | BR4.1–BR4.3 |
| Đơn | BR5.1–BR5.4 |
| Bếp, hủy món New | BR6.1–BR6.6 |
| Realtime | BR7.1–BR7.6 |
| Checkout | BR8.1–BR8.5 |
| API | BR9.1–BR9.2 |

## 5. Trường hợp biên đã xét

- Hai Kitchen bấm cùng một món: thao tác tới trước thắng, thao tác sau nhận `STATUS_CONFLICT` (BR6.2).
- Khách hủy đúng lúc bếp chuyển sang Cooking: thao tác tới trước thắng (BR6.2). Thông báo cuối cùng theo ADR-003 sẽ được U4 chốt.
- Gửi đơn rồi mất phản hồi: lần tự gửi lại cùng khóa trả cùng đơn (BR9.1).
- Gửi giỏ rỗng: 400 `VALIDATION_FAILED` "Your cart is empty".
- Thiết bị 1-A mở QR của 1-B rồi bấm không đồng ý: mã 1-B vẫn còn dùng được (BR3.7).
- Checkout phiên không có đơn: tổng 0 và phiên đóng (BR8.2, BR8.3).
- Máy chủ khởi động lại: epoch đổi, mọi client tải lại toàn bộ (BR7.3). Cookie vẫn còn hiệu lực vì nằm trong DB.
- Bàn archived: không mở phiên được. U1 chưa có thao tác lưu trữ bàn (U2).
- Đổi giá món sau khi đặt: đơn cũ giữ giá chốt (BR5.2). U1 chưa có màn đổi giá; test bằng cách sửa dữ liệu.
