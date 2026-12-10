# Business Rules — U1 `u1-walking-skeleton`

```yaml
rules:
  # ---- BR1: Đăng nhập và phân quyền (StaffAccess, ApiLayer) ----
  - id: BR1.1
    statement: Đăng nhập sai không tiết lộ ô nào sai.
    category: authorization
    applies_to: StaffAccount, StaffSession
    trigger: POST /auth/login
    logic: IF username không tồn tại OR mật khẩu không khớp OR status = locked THEN trả cùng một lỗi WRONG_CREDENTIALS
    violation: 401 "Wrong username or password"; không tạo StaffSession
    source: FR1.1, NFR6
  - id: BR1.2
    statement: Phiên đăng nhập hết hạn đúng 12 giờ sau khi tạo, hoặc khi Log out.
    category: policy
    applies_to: StaffSession
    trigger: mọi yêu cầu có cookie staff_session
    logic: IF now ≥ expiresAt (đồng hồ máy chủ) OR revokedAt có giá trị THEN coi như chưa đăng nhập
    violation: 401 SESSION_EXPIRED
    source: FR1.5, FR3.8
  - id: BR1.3
    statement: Sau khi đăng nhập, mỗi vai trò vào màn chính của mình.
    category: policy
    applies_to: StaffAccount.role
    trigger: đăng nhập thành công, hoặc mở trang gốc khi đã đăng nhập
    logic: Kitchen → K1; Manager → M1; Waiter → W1; SuperAdmin → A1 (ở U1, W1 và A1 là trang khung)
    violation: —
    source: FR1.3
  - id: BR1.4
    statement: Mọi thao tác ở máy chủ được kiểm theo bảng x-roles của contract-summary.
    category: authorization
    applies_to: mọi route HTTP và SSE
    trigger: mỗi yêu cầu
    logic: IF route không công khai AND không xác thực được THEN 401; IF vai trò không có trong x-roles của route THEN 403
    violation: 403 FORBIDDEN "You don't have access"
    source: FR1.4, NFR6
  - id: BR1.5
    statement: Vai trò và trạng thái tài khoản được đọc lại ở mỗi yêu cầu, không lưu trong cookie.
    category: authorization
    applies_to: StaffSession, StaffAccount
    trigger: mỗi yêu cầu của nhân viên
    logic: Tra StaffAccount theo StaffSession mỗi lần; IF status = locked THEN 401
    violation: 401 UNAUTHENTICATED
    source: FR1.4

  # ---- BR2: Dữ liệu mẫu (DemoSetup) ----
  - id: BR2.1
    statement: Lệnh nạp dữ liệu mẫu tạo đủ dữ liệu tối thiểu và chạy lại không tạo trùng.
    category: constraint
    applies_to: DemoSetup
    trigger: lệnh seed
    logic: >
      Upsert theo khóa tự nhiên (username, tên bàn, tên nhóm, tên món, tên nguyên liệu):
      SuperAdmin (isOwner) + ít nhất một Manager, Waiter, Kitchen; ≥ 4 nhóm, ≥ 12 món, ≥ 15 nguyên liệu, ≥ 6 bàn; ShopSettings mẫu.
      Tên món có dấu kèm tên tiếng Anh, ví dụ "Phở Bò (Beef Pho)" (Q3). Chỉ dữ liệu thử.
    violation: —
    source: FR15.1
  - id: BR2.2
    statement: Mật khẩu mọi tài khoản mẫu lấy từ một biến SEED_STAFF_PASSWORD trong .env (Q2).
    category: validation
    applies_to: DemoSetup
    trigger: lệnh seed
    logic: IF SEED_STAFF_PASSWORD thiếu hoặc rỗng THEN dừng trước khi ghi gì và báo lỗi; chạy lại không đổi mật khẩu tài khoản đã có
    violation: lệnh thoát mã khác 0, thông báo "SEED_STAFF_PASSWORD is not set"
    source: FR15.2, NFR7
  - id: BR2.3
    statement: Có lệnh local đặt lại mật khẩu cho một tài khoản bất kỳ, kể cả SuperAdmin.
    category: policy
    applies_to: StaffAccount
    trigger: lệnh reset-password <username>
    logic: Đọc mật khẩu mới từ đầu vào ẩn; băm có salt; thu hồi mọi StaffSession của tài khoản
    violation: username không tồn tại → thoát mã khác 0
    source: FR15.3
  - id: BR2.4
    statement: Không có mật khẩu hay khóa thật trong mã nguồn và gói web đã build.
    category: policy
    applies_to: toàn bộ repo
    trigger: lệnh kiểm tra local
    logic: Bí mật chỉ đọc từ .env ở máy chủ; .env.example chỉ có tên biến; bước kiểm tìm chuỗi bí mật trong thư mục build
    violation: lệnh kiểm tra đỏ
    source: NFR7

  # ---- BR3: Phiên và QR (TableSessions) ----
  - id: BR3.1
    statement: Chỉ Manager và SuperAdmin mở phiên.
    category: authorization
    applies_to: TableSession
    trigger: POST /sessions
    logic: IF vai trò ∉ {Manager, SuperAdmin} THEN từ chối; IF bàn archived THEN 404
    violation: 403 FORBIDDEN
    source: FR3.1
  - id: BR3.2
    statement: Tên phiên là tên bàn + chữ nhỏ nhất chưa dùng trong các phiên đang mở của bàn.
    category: calculation
    applies_to: TableSession.label
    trigger: mở phiên
    logic: Duyệt A, B, …, Z, AA, AB, …; chọn chữ đầu tiên không có trong các phiên open của bàn; tăng openSessionCount và đặt hasSessionHistory trong cùng tx (ADR-009)
    violation: —
    source: FR3.1
  - id: BR3.3
    statement: Mã QR có ≥ 128 bit ngẫu nhiên và hết hạn đúng 15 phút sau khi tạo.
    category: validation
    applies_to: JoinCode
    trigger: tạo mã; dùng mã
    logic: IF now ≥ expiresAt (đồng hồ máy chủ; đúng mốc 15:00 là hết hạn) OR invalidatedAt có giá trị THEN mã không hợp lệ
    violation: C6 "This QR code is not valid" (410 JOIN_CODE_EXPIRED)
    source: FR3.3, FR3.8, NFR6
  - id: BR3.4
    statement: Mã chỉ bị dùng khi trình duyệt gửi yêu cầu vào phiên, và chỉ cho một thiết bị.
    category: constraint
    applies_to: JoinCode
    trigger: POST /join/{code} ("Start ordering")
    logic: Mở trang (GET) không dùng mã; khi POST, cập nhật có điều kiện usedAt IS NULL; đúng một thiết bị thắng; tạo GuestDevice và cookie guest_device
    violation: 409 JOIN_CODE_USED → C6 "This QR code is not valid"
    source: FR3.3, FR3.9
  - id: BR3.5
    statement: Thiết bị đã vào phiên giữ quyền tới khi phiên đóng, kể cả khi tải lại trang.
    category: policy
    applies_to: GuestDevice
    trigger: mọi yêu cầu có cookie guest_device
    logic: Cookie lâu dài (HttpOnly, Secure, SameSite=Lax); IF phiên open AND leftAt rỗng THEN thiết bị hợp lệ; cập nhật lastSeenAt
    violation: phiên đóng → SESSION_CLOSED, chuyển C6
    source: FR3.4
  - id: BR3.6
    statement: Mọi thao tác của khách chỉ có hiệu lực trên phiên của chính thiết bị đó và khi phiên đang mở.
    category: authorization
    applies_to: GuestDevice, mọi route khách
    trigger: mọi yêu cầu của khách có sessionId
    logic: IF sessionId trong đường dẫn ≠ sessionId của thiết bị THEN 403; IF phiên closed THEN 409 SESSION_CLOSED
    violation: 403 FORBIDDEN hoặc 409 SESSION_CLOSED
    source: NFR5, NFR6, FR8.5
  - id: BR3.7
    statement: Thiết bị đang ở một phiên mở mà mở QR của phiên khác thì phải xác nhận trước khi chuyển (Q1).
    category: policy
    applies_to: GuestDevice, JoinCode
    trigger: trang "Start ordering" của mã thuộc phiên khác, khi thiết bị đang có phiên open
    logic: >
      Hiện "Leave session <cũ> and join <mới>?". Đồng ý → POST /join kèm leaveCurrent=true: dùng mã, đặt leftAt cho GuestDevice cũ,
      tạo GuestDevice mới, đổi cookie. Không đồng ý → ở lại, mã không bị dùng.
      IF phiên cũ đã closed THEN không hỏi, vào thẳng.
    violation: 'POST không có leaveCurrent khi thiết bị đang ở phiên open khác → 409 SESSION_SWITCH_REQUIRED "Leave your current session first" (mã mới, U1 bổ sung vào enum ErrorCode). GET /join/{code} trả thêm currentSessionLabel (nullable) để hiện câu hỏi.'
    source: FR3.4 (quyết định Q1 của Functional Design)
  - id: BR3.8
    statement: Màn M2 đếm ngược thời hạn mã và cho tạo mã mới khi hết hạn (Q4).
    category: policy
    applies_to: JoinCode, màn M2
    trigger: hiện QR
    logic: Đếm ngược từ expiresAt máy chủ trả về; về 0:00 thì làm mờ QR, hiện "Expired" và nút "New QR"; bấm → POST /sessions/{id}/join-codes
    violation: —
    source: FR3.2, FR3.5

  # ---- BR4: Menu và giỏ (MenuCatalog, SharedCart) ----
  - id: BR4.1
    statement: Khách chỉ thấy món đang bán, theo nhóm.
    category: constraint
    applies_to: Dish, Category
    trigger: GET /menu
    logic: Lấy món hidden = false AND archived = false trong nhóm chưa lưu trữ; ở U1 chưa có thao tác Sold out (U3), món soldOut = true vẫn bị loại khỏi danh sách có thể thêm
    violation: —
    source: FR4.1
  - id: BR4.2
    statement: Số lượng 1–20, ghi chú tối đa 200 ký tự.
    category: validation
    applies_to: CartLine
    trigger: thêm hoặc sửa dòng giỏ
    logic: IF quantity ∉ [1, 20] OR len(note) > 200 THEN từ chối
    violation: 400 VALIDATION_FAILED
    source: FR4.3
  - id: BR4.3
    statement: Mỗi phiên mở có một giỏ chung; mọi thay đổi tăng version và đẩy tới các thiết bị của phiên.
    category: policy
    applies_to: Cart, CartLine
    trigger: thêm hoặc sửa dòng giỏ
    logic: Ghi dòng kèm addedBy; version += 1; đăng ký sự kiện cart.changed vào tx; sửa cùng dòng thì thay đổi tới máy chủ sau cùng được giữ
    violation: phiên đóng → 409 SESSION_CLOSED
    source: FR4.4

  # ---- BR5: Đơn (Ordering) ----
  - id: BR5.1
    statement: Gửi giỏ tạo đúng một đơn cho mỗi lần bấm, làm trống giỏ trong cùng transaction.
    category: constraint
    applies_to: Order, OrderItem, Cart
    trigger: POST /sessions/{id}/orders (Idempotency-Key)
    logic: >
      Giỏ rỗng → 400. Trong một tx: tạo Order + OrderItem, registerItems ở KitchenWorkflow (New),
      markEverOrdered ở MenuCatalog, xóa dòng giỏ, version += 1. Gửi lại cùng khóa → kết quả cũ (BR9.1).
    violation: 409 SESSION_CLOSED; 409 DISH_UNAVAILABLE nếu món không còn bán
    source: FR4.5, NFR4
  - id: BR5.2
    statement: Giá và tên món được chốt lúc gửi.
    category: calculation
    applies_to: OrderItem
    trigger: tạo đơn
    logic: unitPrice = Dish.sellingPrice tại thời điểm tx; dishNameSnapshot = Dish.name; đổi giá sau đó không ảnh hưởng
    violation: —
    source: FR4.6
  - id: BR5.3
    statement: History hiện từng món kèm trạng thái và tổng tạm tính không tính món hủy.
    category: calculation
    applies_to: OrderItem, ItemProgress
    trigger: GET /sessions/{id}/history
    logic: Món chưa Served xếp cũ → mới, món Served ở cuối, món Cancelled hiện nhãn "Cancelled"; subtotal = Σ unitPrice × quantity của món status ≠ Cancelled
    violation: —
    source: FR4.8
  - id: BR5.4
    statement: Không tạo đơn cho phiên đã đóng.
    category: constraint
    applies_to: Order
    trigger: gửi đơn
    logic: IF phiên closed THEN từ chối và thiết bị chuyển C6
    violation: 409 SESSION_CLOSED
    source: FR8.5

  # ---- BR6: Bếp (KitchenWorkflow) ----
  - id: BR6.1
    statement: Chuyển trạng thái tiến theo vai trò.
    category: authorization
    applies_to: ItemProgress.status
    trigger: POST /items/{id}/advance
    logic: New → Cooking → Ready chỉ Kitchen; Ready → Served Kitchen hoặc Waiter; Manager, SuperAdmin không chuyển
    violation: 403 FORBIDDEN
    source: FR5.2
  - id: BR6.2
    statement: Thao tác trên một món chỉ áp dụng khi trạng thái và version vẫn đúng như người bấm thấy.
    category: constraint
    applies_to: ItemProgress
    trigger: mọi lệnh trên món (advance, cancel)
    logic: Cập nhật có điều kiện status = expectedStatus AND version = version gửi lên; thành công → version += 1, statusChangedAt = now
    violation: 409 STATUS_CONFLICT kèm trạng thái hiện tại ("This item is already Cooking", "This item was cancelled")
    source: FR5.6
  - id: BR6.3
    statement: Thẻ đơn nằm ở cột của trạng thái thấp nhất trong các món chưa hủy; đơn mọi món đã hủy không hiện.
    category: calculation
    applies_to: K1
    trigger: dựng bảng bếp
    logic: Thứ tự New < Cooking < Ready < Served; cột = min(status) trên món status ≠ Cancelled; không còn món → ẩn thẻ
    violation: —
    source: FR5.1, FR5.3
  - id: BR6.4
    statement: Cột Served chỉ gồm đơn của ngày hiện tại theo giờ Việt Nam.
    category: calculation
    applies_to: K1
    trigger: dựng bảng bếp
    logic: 'Thẻ ở cột Served chỉ hiện khi max(statusChangedAt) của các món Served trong thẻ ≥ 00:00 hôm nay (UTC+7)'
    violation: —
    source: FR5.1, NFR13
  - id: BR6.5
    statement: Manager và SuperAdmin xem K1 nhưng không có nút chuyển trạng thái.
    category: authorization
    applies_to: K1
    trigger: mở K1
    logic: IF vai trò ∈ {Manager, SuperAdmin} THEN K1 chỉ đọc (BR6.1 vẫn chặn ở máy chủ)
    violation: —
    source: FR5.2
  - id: BR6.6
    statement: Món New được hủy thẳng bởi khách của phiên, Waiter, Manager hoặc SuperAdmin; món hủy không tính tiền.
    category: policy
    applies_to: ItemProgress
    trigger: POST /items/{id}/cancel (cancelItem)
    logic: IF status = New AND phiên open THEN status = Cancelled (qua BR6.2), đăng ký item.changed; món biến khỏi K1 (BR6.3)
    violation: status ≠ New → 409 STATUS_CONFLICT; phiên đóng → 409 SESSION_CLOSED
    source: FR4.9, ADR-003

  # ---- BR7: Realtime ----
  - id: BR7.1
    statement: Sự kiện chỉ phát sau khi transaction ngoài cùng commit.
    category: constraint
    applies_to: bus sự kiện
    trigger: mọi thao tác ghi
    logic: Khối đăng ký sự kiện vào tx; commit → gắn seq theo kênh và phát trong cùng bước đồng bộ; rollback → bỏ
    violation: —
    source: FR6.1, ADR-006, ADR-011
  - id: BR7.2
    statement: Chỉ người có quyền mới đăng ký được kênh.
    category: authorization
    applies_to: kênh session:<id>, kitchen, staff
    trigger: GET /realtime/stream, /realtime/snapshot
    logic: kitchen = Kitchen, Manager, SuperAdmin; staff = Manager, SuperAdmin, Waiter; session:<id> = thiết bị của phiên hoặc nhân viên có quyền xem phiên
    violation: 403 FORBIDDEN
    source: NFR6
  - id: BR7.3
    statement: Nối lại không thiếu và không trùng nhờ epoch, seq theo kênh và ảnh chụp.
    category: policy
    applies_to: client realtime
    trigger: kết nối lại
    logic: Mở luồng và đệm → GET snapshot cùng danh sách kênh → bỏ sự kiện có seq ≤ seq của kênh trong ảnh chụp → áp dụng phần còn lại; epoch khác → tải lại toàn bộ; dự phòng chỉ áp dụng version lớn hơn
    violation: —
    source: FR6.2, NFR3
  - id: BR7.4
    statement: Mất kết nối thì hiện "Reconnecting..." và tự nối lại.
    category: policy
    applies_to: mọi màn realtime
    trigger: luồng SSE đứt hoặc không nhận heartbeat 30 giây
    logic: Hiện banner; thử lại với độ trễ tăng dần 1, 2, 4, tối đa 10 giây; nối được thì đồng bộ theo BR7.3 rồi ẩn banner
    violation: —
    source: FR6.2
  - id: BR7.5
    statement: Thay đổi hiện trên các màn liên quan trong ≤ 2 giây ở quy mô demo.
    category: policy
    applies_to: Realtime
    trigger: sự kiện sau commit
    logic: Đẩy ngay sau commit, không gom lô; heartbeat 15 giây; đo theo NFR2 với 20 bàn, 40 phiên, 60 thiết bị
    violation: —
    source: FR6.1, NFR2, NFR8
  - id: BR7.6
    statement: Phiên đóng thì mọi thiết bị của phiên chuyển sang C6.
    category: policy
    applies_to: GuestDevice
    trigger: sự kiện session.closed, hoặc yêu cầu bị trả SESSION_CLOSED
    logic: Client nhận session.closed hoặc SESSION_CLOSED → chuyển C6 (cảm ơn + thông tin quán)
    violation: —
    source: FR6.3

  # ---- BR8: Checkout ----
  - id: BR8.1
    statement: Chỉ Manager và SuperAdmin checkout.
    category: authorization
    applies_to: CheckoutRecord
    trigger: POST /sessions/{id}/checkout
    logic: x-roles (BR1.4)
    violation: 403 FORBIDDEN
    source: FR8.1
  - id: BR8.2
    statement: Ở U1, checkout chỉ khi mọi món chưa hủy đã Served, hoặc phiên chưa có đơn.
    category: constraint
    applies_to: TableSession
    trigger: preview và confirm checkout
    logic: IF tồn tại món status ∈ {New, Cooking, Ready} THEN chặn (U6 mở các lựa chọn Take away/Cancel/Wait)
    violation: '409 CHECKOUT_WAIT "Some items are not served yet"'
    source: FR8.3 (phần tối thiểu)
  - id: BR8.3
    statement: Tổng = Σ giá chốt × số lượng của món chưa hủy; không thuế phí; thanh toán "Cash at counter".
    category: calculation
    applies_to: CheckoutRecord.total
    trigger: preview và confirm
    logic: total = Σ unitPrice × quantity với status ≠ Cancelled; fingerprint = băm danh sách (orderItemId, status, version) + total
    violation: fingerprint khác lúc confirm → 409 ORDER_CHANGED
    source: FR8.2, FR8.7
  - id: BR8.4
    statement: Checkout ghi bản ghi, đóng phiên và vô hiệu mã trong một transaction.
    category: constraint
    applies_to: CheckoutRecord, TableSession, JoinCode
    trigger: confirm checkout
    logic: 'Một tx: ghi CheckoutRecord; closeSession (status = closed, closedAt, invalidatedAt cho mọi JoinCode chưa dùng, openSessionCount -= 1); phát session.closed sau commit'
    violation: lỗi giữa chừng → rollback toàn bộ, 500 CHECKOUT_FAILED (chi tiết ở U6)
    source: FR8.4
  - id: BR8.5
    statement: Sau checkout, 100% thao tác ghi của thiết bị thuộc phiên bị từ chối; phiên khác cùng bàn không bị ảnh hưởng.
    category: authorization
    applies_to: mọi route ghi của khách
    trigger: sau checkout
    logic: 'BR3.6 kiểm phiên open ở mọi route ghi (thêm giỏ, sửa giỏ, gửi đơn, hủy món, tạo QR mời), và phép kiểm nằm trong cùng transaction với lệnh ghi; checkout cũng đóng phiên trong một transaction, nên không có lệnh ghi nào lọt qua sau checkout'
    violation: 409 SESSION_CLOSED
    source: FR8.5, NFR5

  # ---- BR9: Giao tiếp API ----
  - id: BR9.1
    statement: Thao tác ghi có Idempotency-Key trả lại đúng kết quả lần đầu khi gửi lại.
    category: constraint
    applies_to: IdempotencyRecord
    trigger: mọi route có tham số IdempotencyKey
    logic: Theo mục Idempotency của contract-summary (savepoint; 4xx lưu; 5xx rollback; cùng khóa khác nội dung → 422; join dùng mã băm QR làm actor)
    violation: 422 IDEMPOTENCY_KEY_REUSED
    source: NFR4
  - id: BR9.2
    statement: Mọi lỗi trả về dạng { code, message, details? } với message tiếng Anh hiện được ngay.
    category: policy
    applies_to: ApiLayer
    trigger: mọi lỗi
    logic: DomainError → HTTP theo bảng mã lỗi; lỗi lạ → 500 INTERNAL, ghi log thời điểm và loại lỗi, không ghi bí mật
    violation: —
    source: NFR14
```

## Tóm tắt

| Nhóm | Quy tắc | Nội dung chính |
|---|---|---|
| BR1 | 1.1–1.5 | Đăng nhập, 12 giờ, màn theo vai trò, `x-roles`, đọc vai trò mỗi yêu cầu |
| BR2 | 2.1–2.4 | Dữ liệu mẫu idempotent, mật khẩu chung từ `.env`, đặt lại mật khẩu, không lộ bí mật |
| BR3 | 3.1–3.8 | Mở phiên, đặt tên, mã QR 128 bit / 15 phút / một lần, giữ quyền thiết bị, đổi phiên có hỏi, M2 đếm ngược |
| BR4 | 4.1–4.3 | Menu đang bán, giới hạn số lượng và ghi chú, giỏ chung |
| BR5 | 5.1–5.4 | Gửi đơn một lần, chốt giá, History và tổng tạm tính, chặn khi phiên đóng |
| BR6 | 6.1–6.6 | Chuyển trạng thái theo vai trò, tranh chấp, cột bếp, cột Served theo ngày VN, K1 chỉ đọc, hủy món New |
| BR7 | 7.1–7.6 | Sự kiện sau commit, quyền kênh, nối lại, banner, ≤ 2 giây, chuyển C6 |
| BR8 | 8.1–8.5 | Ai checkout, điều kiện ở U1, tính tổng, một transaction, chặn 100% sau checkout |
| BR9 | 9.1–9.2 | Idempotency, dạng lỗi |
