# Danh mục khối logic — Demo đặt món tại bàn

Đầu vào:
- `requirements.md`: FR1–FR15, bảng phân quyền, NFR1–NFR16;
- `stories.md`: US1.1–US9.3;
- `team-practices.md`;
- `domain-design-questions.md`: Q1–Q8, đã xác nhận tóm tắt;
- `mockups.md` và `interaction-spec.md`.

Phạm vi của tài liệu này:
- Mỗi khối là **phần mã mình viết**. SQLite, SSE, DeepSeek, Google AI Studio và Google ADK là phụ thuộc bên ngoài, không phải khối.
- Kiểu dữ liệu, ràng buộc và lực lượng quan hệ chốt ở Functional Design.

Các quyết định chính nằm ở `decisions.md` (ADR-001 tới ADR-011).

## Ràng buộc cố định (ADR-011, review R-01)

- **Một tiến trình, một cơ sở dữ liệu:**
  - Mọi khối nghiệp vụ và Realtime chạy trong **một tiến trình máy chủ** và dùng **một file SQLite**.
  - Units Generation có thể chia mã thành nhiều package. Units Generation không tách các khối này ra nhiều tiến trình nếu không thay đồng thời bus sự kiện, transaction và bộ đếm ở ADR-006 và ADR-009.
- **Transaction xuyên khối:**
  - Khối điều phối mở một ngữ cảnh transaction (`tx`). Có hai khối điều phối: SharedCart khi gửi đơn và Checkout khi checkout.
  - Mọi lời gọi ghi sang khối khác nhận `tx` làm tham số. Khối được gọi chỉ ghi bảng của chính mình bằng `tx` đó.
  - Một lời gọi ghi không có `tx` tự mở transaction riêng.
  - Không khối nào đọc hoặc ghi bảng của khối khác.
- **Sự kiện:** mỗi khối đăng ký sự kiện vào `tx`. Bus chỉ phát các sự kiện đó sau khi transaction **ngoài cùng** commit. Nếu rollback, sự kiện bị bỏ.

## Lớp giao tiếp `ApiLayer` (không phải khối nghiệp vụ; review R-02)

`ApiLayer` là phần mã ElysiaJS nhận yêu cầu HTTP và SSE. Lớp này không có quy tắc nghiệp vụ và không sở hữu dữ liệu, nên không nằm trong danh mục khối.

Lớp này làm ba việc, theo đúng thứ tự:

1. **Xác thực người thao tác:**
   - nhân viên: cookie phiên đăng nhập, kiểm qua StaffAccess; vai trò được đọc lại ở mỗi yêu cầu;
   - khách: token thiết bị, kiểm qua TableSessions.
2. **Kiểm quyền thô:** dùng chính sách của StaffAccess để kiểm vai trò có được gọi thao tác đó không. Đây là các ô ✓ và – của bảng phân quyền.
3. **Gọi khối nghiệp vụ** và truyền `actor` (loại, id, vai trò) đã xác thực.

Quy tắc kết hợp **vai trò × trạng thái** nằm trong khối sở hữu trạng thái và đọc `actor.role` được truyền vào. Ví dụ:
- Waiter chỉ lùi Served → Ready;
- chỉ Kitchen duyệt yêu cầu hủy;
- khách chỉ hủy thẳng món New.

Khối nghiệp vụ không gọi StaffAccess.

**Đăng ký kênh SSE:**
- Kênh `kitchen` và `staff` chỉ mở sau khi ApiLayer xác thực nhân viên và kiểm vai trò:
  - `kitchen`: Kitchen, Manager, SuperAdmin;
  - `staff`: Manager, SuperAdmin, Waiter.
- Kênh `session:<id>` chỉ mở cho thiết bị thuộc phiên đó, hoặc nhân viên có quyền xem phiên.
- Realtime nhận yêu cầu đăng ký kèm `actor` đã kiểm.

**Giao cho Units Generation (review R-09):**
- ApiLayer phải được gán cho đúng một Unit. Unit đó chịu trách nhiệm xác thực, kiểm quyền thô và đăng ký kênh SSE.
- ApiLayer dùng StaffAccess (xác thực nhân viên, chính sách quyền) và TableSessions (xác thực thiết bị khách).
- Unit nhận ApiLayer phải nằm trong lát cắt đầu-cuối đầu tiên, vì mọi story trong lát cắt đều đi qua lớp này.
- Mọi story trong `traceability.json` đều đi qua ApiLayer, nên không có dòng truy vết riêng cho lớp này.

## Phần A — Danh mục (nguồn chuẩn)

```yaml
components:
  - name: StaffAccess
    summary: Đăng nhập nhân viên, phiên đăng nhập, tài khoản, vai trò và chính sách quyền theo bảng phân quyền.
    behaviour: >
      Xác thực bằng tên đăng nhập và mật khẩu băm có salt; sai thì trả lỗi chung "Wrong username or password".
      Phiên đăng nhập hết hạn sau 12 giờ theo đồng hồ máy chủ hoặc khi Log out.
      Mỗi tài khoản đúng một vai trò: SuperAdmin, Manager, Waiter, Kitchen.
      Tài khoản SuperAdmin được nạp sẵn, không đổi vai trò và không xóa được.
      Chỉ SuperAdmin tạo tài khoản Manager hoặc đổi vai trò lên/xuống Manager; Manager tạo Waiter/Kitchen và đổi giữa hai vai trò này.
      Tên đăng nhập không trùng. Đổi vai trò hoặc khóa tài khoản có hiệu lực từ yêu cầu kế tiếp, vì vai trò được đọc lại mỗi yêu cầu.
      Cung cấp chính sách quyền (vai trò × thao tác) để lớp API kiểm mọi thao tác của nhân viên ở máy chủ (FR1.4).
    responsibilities:
      - Xác thực và phiên đăng nhập nhân viên
      - Quản lý tài khoản và vai trò
      - Chính sách quyền của nhân viên
      - Đặt lại mật khẩu và khóa tài khoản (Could)
    depends_on: []
    dependents:
      - component: DemoSetup
        interaction: tạo tài khoản mẫu và đặt lại mật khẩu bằng lệnh local
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu tài khoản và phiên đăng nhập
    entities:
      - name: StaffAccount
        identifier: staffAccountId
        attributes: [username, displayName, passwordHash, role, status, isOwner, createdAt]
      - name: StaffSession
        identifier: staffSessionId
        attributes: [staffAccountId, createdAt, expiresAt, revokedAt]
        references: []

  - name: ShopProfile
    summary: Thông tin và thương hiệu của quán.
    behaviour: >
      Một bản ghi cài đặt cho một bản cài. Mặc định tên "My Restaurant", không logo.
      Logo chỉ nhận JPEG, PNG, WebP, SVG tối đa 2 MB; lưu trong thư mục local.
      Trả về tên, logo, điện thoại, địa chỉ và màu chính cho mọi màn; thay đổi có hiệu lực từ lần tải trang kế tiếp.
    responsibilities:
      - Lưu và trả cài đặt quán
      - Kiểm tra và lưu logo
    depends_on: []
    dependents:
      - component: DemoSetup
        interaction: nạp cài đặt mẫu
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu cài đặt
      - name: Local file storage
        kind: object-store
        purpose: lưu file logo
    entities:
      - name: ShopSettings
        identifier: shopSettingsId
        attributes: [name, logoPath, phone, address, primaryColor, updatedAt]

  - name: FloorPlan
    summary: Danh sách bàn của quán.
    behaviour: >
      Tạo, sửa, xóa bàn; tên không trùng trong các bàn chưa lưu trữ.
      Không xóa được bàn còn phiên mở ("Close all sessions on this table first").
      Bàn đã từng có phiên thì được lưu trữ thay vì xóa.
      Hai bộ đếm openSessionCount và hasSessionHistory được TableSessions cập nhật bằng lời gọi đồng bộ trong cùng transaction khi mở và đóng phiên (ADR-009), nên FloorPlan không cần gọi ngược TableSessions.
    responsibilities:
      - Quản lý bàn
      - Quyết định xóa hay lưu trữ bàn
    depends_on: []
    dependents:
      - component: TableSessions
        interaction: đọc bàn khi mở phiên; cập nhật số phiên mở và cờ đã có phiên
      - component: DemoSetup
        interaction: nạp bàn mẫu
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu bàn
    entities:
      - name: DiningTable
        identifier: tableId
        attributes: [name, seats, area, archived, openSessionCount, hasSessionHistory]

  - name: MenuCatalog
    summary: Nhóm món, món, nguyên liệu và tình trạng bán của món.
    behaviour: >
      Món có tên (tối đa 80 ký tự), nhóm, giá bán nguyên đồng ≥ 0, mô tả (tối đa 500 ký tự), ảnh JPEG/PNG/WebP tối đa 5 MB.
      Khi bật FR11, người làm nhập giá gốc (tùy chọn) và giá bán; % giảm do hệ thống tính, làm tròn gần nhất, không có trần 90% (quyết định U3 Q1, Q5, Q6); kcal có thể trống; cờ Best Pick.
      Hai cờ độc lập Hidden và SoldOut. Waiter và Manager bật/tắt SoldOut; chỉ Manager sửa món.
      Xóa món có everOrdered = true thì chuyển thành lưu trữ. Cờ everOrdered do Ordering đặt khi tạo đơn (ADR-009).
      Không xóa nhóm còn món chưa lưu trữ (báo số món). Không xóa nguyên liệu đang gắn với món (báo số món).
      Trả "menu đang bán" (không Hidden, không SoldOut, không lưu trữ) cho khách và cho AI.
      Có trường embedding để trống (FR12.3).
    responsibilities:
      - Quản lý nhóm món, món, ảnh món
      - Cờ Hidden, SoldOut, lưu trữ món
      - Quản lý nguyên liệu và gắn vào món
      - Cung cấp giá bán hiện tại và tình trạng bán
    depends_on: []
    dependents:
      - component: SharedCart
        interaction: kiểm món còn bán khi thêm vào giỏ
      - component: Ordering
        interaction: lấy tên và giá bán để chốt; kiểm món còn bán; đánh dấu everOrdered
      - component: Recommendations
        interaction: lấy món đang bán và món Best Pick
      - component: AiAssistant
        interaction: tool đọc menu đang bán, nhóm món, nguyên liệu
      - component: Realtime
        interaction: nhận sự kiện Sold out bật/tắt, món bị ẩn
        style: event
      - component: DemoSetup
        interaction: nạp nhóm món, món, nguyên liệu mẫu
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu menu
      - name: Local file storage
        kind: object-store
        purpose: lưu ảnh món
    entities:
      - name: Category
        identifier: categoryId
        attributes: [name, sortOrder, archived]
      - name: Dish
        identifier: dishId
        attributes: [name, categoryId, sellingPrice, originalPrice, discountPct, kcal, bestPick, description, imagePath, hidden, soldOut, archived, everOrdered, ingredientIds, embedding]
      - name: Ingredient
        identifier: ingredientId
        attributes: [name, unit]

  - name: TableSessions
    summary: Phiên của bàn, mã QR dùng một lần và các thiết bị khách đã vào phiên.
    behaviour: >
      Manager mở phiên trên một bàn; tên phiên là tên bàn + chữ cái tăng dần (1-A, 1-B, ..., 1-AA), không trùng chữ của phiên đang mở.
      Mỗi JoinCode có ít nhất 128 bit ngẫu nhiên, cho đúng một thiết bị vào, hết hạn sau 15 phút theo đồng hồ máy chủ (đúng tại mốc 15:00 là hết hạn).
      Mã chỉ bị dùng khi trình duyệt gửi yêu cầu vào phiên (nút Start ordering), không phải khi mở đường dẫn.
      Hai thiết bị cùng dùng một mã thì đúng một thiết bị thắng (cập nhật có điều kiện usedAt IS NULL).
      Thiết bị đã vào phiên mở lại mã cũ thì được nhận ra qua token thiết bị và vào lại phiên.
      Staff (Manager, Waiter) và thiết bị đã vào phiên tạo được mã mới cho phiên đang mở; mã mới không vô hiệu mã cũ chưa dùng.
      Cung cấp kiểm tra "thiết bị thuộc phiên đang mở" cho mọi khối nhận thao tác của khách; thiết bị của phiên này không bao giờ thao tác được trên phiên khác (NFR6).
      Đóng phiên (do Checkout gọi trong transaction) vô hiệu mọi mã và chặn 100% thao tác của thiết bị thuộc phiên.
    responsibilities:
      - Mở và đóng phiên, đặt tên phiên
      - Tạo và dùng mã QR
      - Đăng ký thiết bị khách và kiểm quyền thiết bị theo phiên
    depends_on:
      - component: FloorPlan
        interaction: đọc tên bàn khi mở phiên; cập nhật số phiên mở và cờ đã có phiên
        style: sync
    dependents:
      - component: SharedCart
        interaction: kiểm thiết bị thuộc phiên đang mở
      - component: Ordering
        interaction: kiểm phiên đang mở và người đặt
      - component: KitchenWorkflow
        interaction: kiểm thiết bị khi khách hủy món hoặc gửi yêu cầu hủy
      - component: Checkout
        interaction: đóng phiên và vô hiệu mã QR trong transaction checkout
      - component: AiAssistant
        interaction: kiểm thiết bị và phiên trước khi trả lời
      - component: Realtime
        interaction: kiểm quyền đăng ký kênh của thiết bị; nhận sự kiện phiên mở/đóng
        style: event
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu phiên, mã và thiết bị
    entities:
      - name: TableSession
        identifier: sessionId
        attributes: [tableId, tableNameSnapshot, label, status, openedAt, openedBy, closedAt]
        references:
          - entity: DiningTable
            owned_by: FloorPlan
            relationship: mỗi phiên thuộc một bàn
      - name: JoinCode
        identifier: joinCodeId
        attributes: [sessionId, tokenHash, createdByKind, createdById, createdAt, expiresAt, usedAt, usedByDeviceId]
      - name: GuestDevice
        identifier: guestDeviceId
        attributes: [sessionId, deviceTokenHash, joinedAt, lastSeenAt]

  - name: SharedCart
    summary: Giỏ chung của một phiên, dùng chung cho mọi thiết bị và cho chế độ đặt hộ.
    behaviour: >
      Một giỏ cho mỗi phiên đang mở. Mỗi dòng ghi thiết bị hoặc nhân viên đã thêm.
      Số lượng 1–20, ghi chú tối đa 200 ký tự. Sửa cùng một dòng thì thay đổi tới máy chủ sau cùng được giữ.
      Mỗi thay đổi tăng version của giỏ. Xóa dòng mà dòng đã bị xóa thì báo "This item was removed by another device".
      Gửi đơn: so version khách gửi với version hiện tại; khác thì từ chối "Cart changed, please review".
      Cùng version thì gọi Ordering tạo đơn và làm trống giỏ trong cùng transaction.
      Từ chối mọi thao tác khi phiên đã đóng.
    responsibilities:
      - Thêm, sửa, xóa dòng giỏ
      - Giữ version của giỏ
      - Gửi giỏ thành đơn
    depends_on:
      - component: TableSessions
        interaction: kiểm thiết bị thuộc phiên đang mở
        style: sync
      - component: MenuCatalog
        interaction: kiểm món còn bán khi thêm
        style: sync
      - component: Ordering
        interaction: tạo đơn từ giỏ khi gửi
        style: sync
    dependents:
      - component: Realtime
        interaction: nhận sự kiện giỏ thay đổi
        style: event
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu giỏ
    entities:
      - name: Cart
        identifier: cartId
        attributes: [sessionId, version, updatedAt]
        references:
          - entity: TableSession
            owned_by: TableSessions
            relationship: mỗi giỏ thuộc đúng một phiên
      - name: CartLine
        identifier: cartLineId
        attributes: [cartId, dishId, quantity, note, addedByKind, addedById, updatedAt]
        references:
          - entity: Dish
            owned_by: MenuCatalog
            relationship: mỗi dòng giỏ là một món
          - entity: GuestDevice
            owned_by: TableSessions
            relationship: dòng giỏ ghi thiết bị đã thêm (khi khách thêm)

  - name: Ordering
    summary: Đơn đã gửi và phần cố định của từng món trong đơn.
    behaviour: >
      Tạo đúng một đơn cho mỗi idempotencyKey (bấm Send hai lần hoặc gửi lại khi mạng chập chờn vẫn một đơn).
      Kiểm phiên đang mở và mọi món còn bán; món nào không còn bán thì từ chối và chỉ ra món đó.
      Chốt tên và giá bán của từng món lúc tạo đơn; đổi giá sau đó không ảnh hưởng.
      Ghi người đặt: khách (thiết bị) hoặc tên nhân viên đặt hộ.
      Trong cùng transaction: đăng ký từng món với KitchenWorkflow và đánh dấu everOrdered ở MenuCatalog.
      Trả lịch sử theo món của một phiên, ghép trạng thái từ KitchenWorkflow; trả số lượng đã đặt (không tính món hủy) cho Recommendations.
    responsibilities:
      - Tạo đơn idempotent từ giỏ
      - Chốt giá
      - Lịch sử đơn theo phiên
    depends_on:
      - component: TableSessions
        interaction: kiểm phiên đang mở và người đặt
        style: sync
      - component: MenuCatalog
        interaction: lấy tên, giá bán, tình trạng bán; đánh dấu everOrdered
        style: sync
      - component: KitchenWorkflow
        interaction: đăng ký món mới vào bảng bếp; đọc trạng thái để ghép lịch sử
        style: sync
    dependents:
      - component: SharedCart
        interaction: tạo đơn từ giỏ
      - component: Checkout
        interaction: đọc món, giá chốt, số lượng của phiên
      - component: Recommendations
        interaction: đọc số lượng đã đặt và các món hay đi cùng nhau
      - component: Realtime
        interaction: nhận sự kiện đơn mới
        style: event
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu đơn
    entities:
      - name: Order
        identifier: orderId
        attributes: [sessionId, idempotencyKey, placedByKind, placedById, placedByName, createdAt]
        references:
          - entity: TableSession
            owned_by: TableSessions
            relationship: mỗi đơn thuộc một phiên
      - name: OrderItem
        identifier: orderItemId
        attributes: [orderId, dishId, dishNameSnapshot, unitPrice, quantity, note]
        references:
          - entity: Dish
            owned_by: MenuCatalog
            relationship: mỗi món trong đơn trỏ tới món gốc, nhưng giữ tên và giá đã chốt

  - name: KitchenWorkflow
    summary: Toàn bộ trạng thái của từng món sau khi gửi, gồm chuyển, lùi, Remake, hủy và yêu cầu hủy.
    behaviour: >
      Trạng thái món là New, Cooking, Ready, Served hoặc Cancelled.
      Kitchen chuyển New → Cooking → Ready; Kitchen hoặc Waiter chuyển Ready → Served.
      Lùi từng bước Served → Ready → Cooking → New; Waiter chỉ lùi Served → Ready.
      Remake đưa món Ready hoặc Served về Cooking, tăng remakeCount, không đổi tiền.
      Mọi thao tác kèm trạng thái người bấm đang thấy (expectedStatus); máy chủ chỉ áp dụng nếu trạng thái vẫn đúng, nên thao tác tới trước thắng (FR5.6).
      Hủy (ADR-003): món New thì khách, Waiter hoặc Manager hủy thẳng.
      Món Cooking hoặc Ready thì khách, Waiter hoặc Manager gửi CancelRequest.
      Chỉ Kitchen duyệt (món thành Cancelled) hoặc từ chối; trong lúc chờ, món giữ trạng thái và có cờ cancelRequested.
      Món Served không hủy được. Mỗi món có tối đa một CancelRequest đang chờ.
      Approve và Reject mang version của món mà bếp đang thấy. Nếu lúc xử lý món đã sang Served,
      hoặc version đã đổi và món không còn ở Cooking/Ready, thì Approve bị từ chối kèm trạng thái hiện tại
      và yêu cầu đóng với quyết định "expired" (review R-04).
      Món chuyển sang Served trong lúc yêu cầu đang chờ thì yêu cầu tự đóng "expired" ngay trong cùng thao tác.
      Quyết định của một CancelRequest là một trong: approved, rejected, expired, superseded by checkout.
      Quy tắc vai trò × trạng thái (Waiter chỉ lùi Served → Ready, chỉ Kitchen duyệt) đọc từ actor.role do ApiLayer truyền vào.
      Món của phiên đã checkout (chỉ còn Take away) vẫn chuyển, lùi, Remake được nhưng không hủy được.
      Checkout áp dụng Take away (đặt takeAway) và Cancel (hủy ngay, bỏ qua duyệt) trong transaction checkout.
      Thẻ bếp nằm ở cột của trạng thái thấp nhất trong các món chưa hủy; đơn mà mọi món đã hủy không hiện.
      Cột Served chỉ gồm món từ 00:00 giờ Việt Nam.
    responsibilities:
      - Vòng đời trạng thái từng món
      - Hủy món và quy trình yêu cầu hủy có bếp duyệt
      - Dữ liệu bảng bếp
    depends_on:
      - component: TableSessions
        interaction: kiểm thiết bị và phiên khi khách hủy hoặc gửi yêu cầu hủy
        style: sync
    dependents:
      - component: Ordering
        interaction: đăng ký món mới; đọc trạng thái món
      - component: Checkout
        interaction: đọc trạng thái món; áp dụng Take away và Cancel
      - component: Realtime
        interaction: nhận sự kiện trạng thái món, yêu cầu hủy, quyết định hủy
        style: event
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: lưu trạng thái món
    entities:
      - name: ItemProgress
        identifier: orderItemId
        attributes: [status, version, remakeCount, takeAway, cancelRequested, sessionId, ticketLabel, dishName, quantity, note, placedByLabel, orderedAt, statusChangedAt]
        references:
          - entity: OrderItem
            owned_by: Ordering
            relationship: mỗi ItemProgress theo dõi đúng một OrderItem (dùng chung khóa)
      - name: CancelRequest
        identifier: cancelRequestId
        attributes: [orderItemId, requestedByKind, requestedById, requestedAt, decision, decidedBy, decidedAt]
        references:
          - entity: OrderItem
            owned_by: Ordering
            relationship: mỗi yêu cầu hủy nhắm vào một món đã gửi

  - name: Checkout
    summary: Điều phối checkout của một phiên theo kiểu tất cả hoặc không có gì.
    behaviour: >
      Chỉ Manager và SuperAdmin checkout.
      Tổng = Σ(giá chốt × số lượng) của các món chưa hủy, không thuế phí; thanh toán ghi "Cash at counter".
      Món chưa Served: mỗi món chọn Take away, Cancel hoặc Wait; có một Wait thì hủy cả lượt, không thay đổi gì.
      Confirm gửi kèm fingerprint của danh sách món và tổng mà Manager đang thấy; khác hiện tại thì từ chối "Order changed, please review".
      Trong một transaction: ghi CheckoutRecord, áp dụng Take away/Cancel ở KitchenWorkflow, đóng phiên và vô hiệu mã ở TableSessions.
      Lỗi giữa chừng thì rollback toàn bộ và báo "Checkout failed. Nothing was changed."
      Phiên chưa có đơn thì checkout với tổng 0.
    responsibilities:
      - Tính tổng và fingerprint
      - Điều phối transaction checkout
    depends_on:
      - component: Ordering
        interaction: đọc món, giá chốt, số lượng
        style: sync
      - component: KitchenWorkflow
        interaction: đọc trạng thái; áp dụng Take away và Cancel
        style: sync
      - component: TableSessions
        interaction: đóng phiên, vô hiệu mã
        style: sync
    dependents:
      - component: Realtime
        interaction: nhận sự kiện phiên đã checkout
        style: event
    external_dependencies:
      - name: SQLite
        kind: database
        purpose: transaction checkout và lưu bản ghi
    entities:
      - name: CheckoutRecord
        identifier: checkoutId
        attributes: [sessionId, total, paymentMethod, checkedOutAt, checkedOutBy, itemDecisions]
        references:
          - entity: TableSession
            owned_by: TableSessions
            relationship: mỗi phiên có tối đa một bản ghi checkout

  - name: Realtime
    summary: Nhận sự kiện nghiệp vụ trong tiến trình và đẩy qua SSE tới đúng kênh.
    behaviour: >
      Các khối phát sự kiện lên bus trong tiến trình sau khi transaction ghi xong (ADR-006).
      Realtime đăng ký nhận, gắn số thứ tự tăng dần và đẩy tới các kênh: session:<id> (thiết bị và nhân viên đang xem phiên), kitchen, staff.
      Kênh session chỉ thiết bị thuộc phiên đó hoặc nhân viên có quyền mới đăng ký được.
      Mỗi kênh có số thứ tự tăng dần và một epoch, là mã ngẫu nhiên tạo lại mỗi lần tiến trình khởi động.
      Khi kết nối lại, client trước hết mở luồng SSE và đệm các sự kiện nhận được.
      Sau đó client tải ảnh chụp trạng thái; ảnh chụp kèm epoch và số thứ tự hiện tại của kênh.
      Client áp dụng ảnh chụp, bỏ các sự kiện đệm có số thứ tự nhỏ hơn hoặc bằng số đó, và áp dụng phần còn lại.
      Epoch khác với epoch client đang giữ (máy chủ đã khởi động lại) thì client tải lại toàn bộ.
      Điều kiện (review R-08): gắn số thứ tự và phát sự kiện ngay sau commit trong một bước đồng bộ, không await xen giữa;
      ảnh chụp đọc dữ liệu và số thứ tự kênh trong cùng một bước đồng bộ.
      Dự phòng: client chỉ áp dụng sự kiện có version món/giỏ lớn hơn version đang giữ.
      Nhờ vậy không thiếu và không trùng (FR6.2, NFR3, review R-05).
      Realtime chỉ nhận đăng ký kênh kèm actor đã được ApiLayer xác thực và kiểm vai trò.
      Sự kiện phiên đóng làm mọi thiết bị của phiên chuyển sang C6.
    responsibilities:
      - Quản lý kết nối SSE và kênh
      - Lọc và đẩy sự kiện
      - Kiểm quyền đăng ký kênh
    depends_on:
      - component: TableSessions
        interaction: kiểm quyền thiết bị khi đăng ký kênh; nghe phiên mở/đóng
        style: event
      - component: SharedCart
        interaction: nghe giỏ thay đổi
        style: event
      - component: Ordering
        interaction: nghe đơn mới
        style: event
      - component: KitchenWorkflow
        interaction: nghe trạng thái món, yêu cầu hủy
        style: event
      - component: Checkout
        interaction: nghe phiên đã checkout
        style: event
      - component: MenuCatalog
        interaction: nghe Sold out và món bị ẩn
        style: event
    dependents: []
    external_dependencies:
      - name: SSE (HTTP Server-Sent Events)
        kind: other
        purpose: kênh đẩy một chiều tới trình duyệt
    entities: []

  - name: Recommendations
    summary: Gợi ý Most Ordered và Often ordered together (Should).
    behaviour: >
      Most Ordered là 5 món có tổng số lượng đặt cao nhất trong 30 ngày, không tính món hủy; bằng nhau thì xếp theo tên.
      Chưa có đơn thì không có nhãn.
      Often ordered together gợi ý tối đa 3 món hay nằm chung đơn với các món trong giỏ.
      Không gợi ý món đã trong giỏ, Sold out hoặc ẩn; thiếu lịch sử thì dùng Best Pick.
      Chỉ đọc, không sở hữu dữ liệu; có thể tắt mà không ảnh hưởng đặt món.
    responsibilities:
      - Tính Most Ordered
      - Tính món hay đi cùng
    depends_on:
      - component: Ordering
        interaction: đọc số lượng đã đặt và cặp món cùng đơn
        style: sync
      - component: MenuCatalog
        interaction: đọc món đang bán và Best Pick
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: AiAssistant
    summary: Trợ lý AI dựng trên Google ADK - tư vấn món cho khách (Should) và điền form món cho quản lý (Could).
    behaviour: >
      Mỗi tính năng là một agent ADK với bộ tool riêng, mỗi tool khai báo vai trò được dùng (ADR-007).
      Agent tư vấn của khách chỉ có tool đọc menu đang bán (mô tả cắt 200 ký tự) và nguyên liệu; không có tool sửa giỏ hay gửi đơn.
      Agent trả gợi ý có cấu trúc (mã món, số lượng, lý do); gợi ý có mã món không đang bán bị bỏ; sai cấu trúc thì chỉ hiện chữ.
      Không gửi dữ liệu của phiên hay khách khác. Từ chối lịch sự câu hỏi ngoài chủ đề.
      Gọi DeepSeek trước, lỗi hoặc quá 15 giây thì Google AI Studio (15 giây); cả hai lỗi thì báo "The assistant is unavailable right now. You can still order from the menu."
      Khóa API đọc từ .env, không bao giờ trả về trình duyệt hay ghi vào log.
      Giới hạn 20 câu hỏi mỗi phiên mỗi 10 phút.
      Agent điền form món chỉ dành cho Manager, chỉ đọc nhóm món và nguyên liệu, không lưu món.
    responsibilities:
      - Agent tư vấn món và agent điền form món
      - Bộ tool có phân quyền
      - Chuyển nhà cung cấp dự phòng và giới hạn số câu hỏi
    depends_on:
      - component: MenuCatalog
        interaction: tool đọc menu đang bán, nhóm món, nguyên liệu
        style: sync
      - component: TableSessions
        interaction: kiểm thiết bị và phiên của người hỏi
        style: sync
    dependents: []
    external_dependencies:
      - name: Google ADK
        kind: other
        purpose: khung agent và tool
      - name: DeepSeek API
        kind: third-party-api
        purpose: mô hình chính
      - name: Google AI Studio API
        kind: third-party-api
        purpose: mô hình dự phòng
      - name: SQLite
        kind: database
        purpose: lưu bộ đếm câu hỏi
    entities:
      - name: AiChatQuota
        identifier: sessionId
        attributes: [windowStartedAt, questionCount]
        references:
          - entity: TableSession
            owned_by: TableSessions
            relationship: mỗi bộ đếm thuộc một phiên

  - name: DemoSetup
    summary: Lệnh local nạp dữ liệu mẫu và đặt lại mật khẩu.
    behaviour: >
      Nạp SuperAdmin, ít nhất một tài khoản mỗi vai trò, ≥ 4 nhóm món, ≥ 12 món, ≥ 15 nguyên liệu, ≥ 6 bàn; chạy lại không tạo trùng.
      Mật khẩu mẫu đọc từ .env hoặc in ra một lần; không ghi cứng trong mã.
      Lệnh đặt lại mật khẩu cho một tài khoản bất kỳ, kể cả SuperAdmin.
      Chỉ dữ liệu thử, không dữ liệu khách thật.
    responsibilities:
      - Nạp dữ liệu mẫu idempotent
      - Đặt lại mật khẩu
    depends_on:
      - component: StaffAccess
        interaction: tạo tài khoản, đặt lại mật khẩu
        style: sync
      - component: ShopProfile
        interaction: nạp cài đặt mẫu
        style: sync
      - component: FloorPlan
        interaction: nạp bàn mẫu
        style: sync
      - component: MenuCatalog
        interaction: nạp menu mẫu
        style: sync
    dependents: []
    external_dependencies: []
    entities: []
```

## Phần B — Góc nhìn cho người đọc

### Sơ đồ khối

```mermaid
graph LR
  DemoSetup -->|tạo tài khoản| StaffAccess
  DemoSetup -->|cài đặt mẫu| ShopProfile
  DemoSetup -->|bàn mẫu| FloorPlan
  DemoSetup -->|menu mẫu| MenuCatalog
  TableSessions -->|đọc bàn, cập nhật bộ đếm| FloorPlan
  SharedCart -->|kiểm thiết bị| TableSessions
  SharedCart -->|kiểm món còn bán| MenuCatalog
  SharedCart -->|tạo đơn| Ordering
  Ordering -->|kiểm phiên| TableSessions
  Ordering -->|chốt giá, everOrdered| MenuCatalog
  Ordering -->|đăng ký món, đọc trạng thái| KitchenWorkflow
  KitchenWorkflow -->|kiểm thiết bị khi hủy| TableSessions
  Checkout -->|đọc món| Ordering
  Checkout -->|Take away, Cancel| KitchenWorkflow
  Checkout -->|đóng phiên| TableSessions
  Recommendations -->|số lượng đã đặt| Ordering
  Recommendations -->|món đang bán| MenuCatalog
  AiAssistant -->|tool đọc menu| MenuCatalog
  AiAssistant -->|kiểm phiên| TableSessions
  Realtime -.->|sự kiện| TableSessions
  Realtime -.->|sự kiện| SharedCart
  Realtime -.->|sự kiện| Ordering
  Realtime -.->|sự kiện| KitchenWorkflow
  Realtime -.->|sự kiện| Checkout
  Realtime -.->|sự kiện| MenuCatalog
```

Mũi tên liền là lời gọi đồng bộ. Mũi tên đứt là Realtime nghe sự kiện từ bus; khối phát sự kiện không biết Realtime.

Dạng chữ cho sơ đồ trên:
- **DemoSetup** gọi StaffAccess, ShopProfile, FloorPlan, MenuCatalog.
- **TableSessions** gọi FloorPlan.
- **SharedCart** gọi TableSessions, MenuCatalog, Ordering.
- **Ordering** gọi TableSessions, MenuCatalog, KitchenWorkflow.
- **KitchenWorkflow** gọi TableSessions.
- **Checkout** gọi Ordering, KitchenWorkflow, TableSessions.
- **Recommendations** gọi Ordering, MenuCatalog.
- **AiAssistant** gọi MenuCatalog, TableSessions.
- **Realtime** nghe sự kiện từ TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, MenuCatalog.
- Không có vòng lặp.

### Tóm tắt khối

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| StaffAccess | Đăng nhập, tài khoản, vai trò, chính sách quyền | — | DemoSetup | StaffAccount, StaffSession |
| ShopProfile | Cài đặt quán | — | DemoSetup | ShopSettings |
| FloorPlan | Bàn | — | TableSessions, DemoSetup | DiningTable |
| MenuCatalog | Nhóm món, món, nguyên liệu, Hidden/Sold out | — | SharedCart, Ordering, Recommendations, AiAssistant, Realtime, DemoSetup | Category, Dish, Ingredient |
| TableSessions | Phiên, mã QR, thiết bị khách | FloorPlan | SharedCart, Ordering, KitchenWorkflow, Checkout, AiAssistant, Realtime | TableSession, JoinCode, GuestDevice |
| SharedCart | Giỏ chung có version | TableSessions, MenuCatalog, Ordering | Realtime | Cart, CartLine |
| Ordering | Đơn idempotent, chốt giá, lịch sử | TableSessions, MenuCatalog, KitchenWorkflow | SharedCart, Checkout, Recommendations, Realtime | Order, OrderItem |
| KitchenWorkflow | Trạng thái món, hủy, yêu cầu hủy | TableSessions | Ordering, Checkout, Realtime | ItemProgress, CancelRequest |
| Checkout | Checkout tất cả hoặc không có gì | Ordering, KitchenWorkflow, TableSessions | Realtime | CheckoutRecord |
| Realtime | Bus sự kiện → SSE theo kênh | TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, MenuCatalog (event) | — | — |
| Recommendations | Most Ordered, món hay đi cùng | Ordering, MenuCatalog | — | — |
| AiAssistant | Agent ADK có tool phân quyền | MenuCatalog, TableSessions | — | AiChatQuota |
| DemoSetup | Dữ liệu mẫu, đặt lại mật khẩu | StaffAccess, ShopProfile, FloorPlan, MenuCatalog | — | — |

### Sở hữu thực thể

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| StaffAccount | StaffAccess | staffAccountId | username, displayName, passwordHash, role, status, isOwner, createdAt | — |
| StaffSession | StaffAccess | staffSessionId | staffAccountId, createdAt, expiresAt, revokedAt | — |
| ShopSettings | ShopProfile | shopSettingsId | name, logoPath, phone, address, primaryColor, updatedAt | — |
| DiningTable | FloorPlan | tableId | name, seats, area, archived, openSessionCount, hasSessionHistory | — |
| Category | MenuCatalog | categoryId | name, sortOrder, archived | — |
| Dish | MenuCatalog | dishId | name, categoryId, sellingPrice, originalPrice, discountPct, kcal, bestPick, description, imagePath, hidden, soldOut, archived, everOrdered, ingredientIds, embedding | — |
| Ingredient | MenuCatalog | ingredientId | name, unit | — |
| TableSession | TableSessions | sessionId | tableId, tableNameSnapshot, label, status, openedAt, openedBy, closedAt | DiningTable (FloorPlan) |
| JoinCode | TableSessions | joinCodeId | sessionId, tokenHash, createdByKind, createdById, createdAt, expiresAt, usedAt, usedByDeviceId | — |
| GuestDevice | TableSessions | guestDeviceId | sessionId, deviceTokenHash, joinedAt, lastSeenAt | — |
| Cart | SharedCart | cartId | sessionId, version, updatedAt | TableSession (TableSessions) |
| CartLine | SharedCart | cartLineId | cartId, dishId, quantity, note, addedByKind, addedById, updatedAt | Dish (MenuCatalog), GuestDevice (TableSessions) |
| Order | Ordering | orderId | sessionId, idempotencyKey, placedByKind, placedById, placedByName, createdAt | TableSession (TableSessions) |
| OrderItem | Ordering | orderItemId | orderId, dishId, dishNameSnapshot, unitPrice, quantity, note | Dish (MenuCatalog) |
| ItemProgress | KitchenWorkflow | orderItemId | status, version, remakeCount, takeAway, cancelRequested, sessionId, ticketLabel, dishName, quantity, note, placedByLabel, orderedAt, statusChangedAt | OrderItem (Ordering) |
| CancelRequest | KitchenWorkflow | cancelRequestId | orderItemId, requestedByKind, requestedById, requestedAt, decision, decidedBy, decidedAt | OrderItem (Ordering) |
| CheckoutRecord | Checkout | checkoutId | sessionId, total, paymentMethod, checkedOutAt, checkedOutBy, itemDecisions | TableSession (TableSessions) |
| AiChatQuota | AiAssistant | sessionId | windowStartedAt, questionCount | TableSession (TableSessions) |

### Phụ thuộc bên ngoài

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| StaffAccess, ShopProfile, FloorPlan, MenuCatalog, TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, AiAssistant | SQLite (qua Drizzle) | database | Lưu dữ liệu; Checkout và gửi đơn dùng transaction |
| ShopProfile, MenuCatalog | Local file storage | object-store | Logo và ảnh món |
| Realtime | SSE | other | Đẩy cập nhật tới trình duyệt |
| AiAssistant | Google ADK | other | Khung agent và tool |
| AiAssistant | DeepSeek API | third-party-api | Mô hình chính |
| AiAssistant | Google AI Studio API | third-party-api | Mô hình dự phòng |

### Lý do tách khối

| Component | Vì sao là một khối riêng |
|---|---|
| StaffAccess | Mối quan tâm riêng về bảo mật; dữ liệu nhạy cảm (mật khẩu băm) chỉ nằm ở một chỗ |
| ShopProfile | Dữ liệu riêng, ít đổi, mọi màn đều đọc |
| FloorPlan | Dữ liệu cấu hình ít đổi, khác vòng đời với phiên |
| MenuCatalog | Dữ liệu do quản lý soạn; đổi theo nhịp khác với đơn |
| TableSessions | Ranh giới bảo mật của khách: mọi kiểm tra quyền của thiết bị đi qua đây |
| SharedCart | Dữ liệu đổi liên tục, ghi đè theo thay đổi sau cùng, có version (Q2) |
| Ordering | Bản ghi bất biến sau khi tạo (giá chốt); khác hẳn tính chất của giỏ |
| KitchenWorkflow | Máy trạng thái có tranh chấp đồng thời; giữ một chỗ duy nhất cho mọi thao tác trên món (Q1, Q7) |
| Checkout | Điều phối nhiều khối trong một transaction (Q3) |
| Realtime | Hạ tầng đẩy tin; tách để các khối nghiệp vụ không biết SSE (Q4) |
| Recommendations | Tính năng Should, chỉ đọc, bật/tắt được (Q6) |
| AiAssistant | Phụ thuộc bên ngoài không ổn định; tách để lỗi AI không lan sang đặt món (Q5) |
| DemoSetup | Công cụ vận hành, không chạy trong luồng phục vụ |

**Alternatives Rejected:** xem từng ADR trong `decisions.md`:
- Ordering giữ trạng thái món (ADR-002);
- giỏ là đơn nháp (ADR-004);
- checkout nằm trong TableSessions (ADR-005);
- các khối gọi thẳng Realtime (ADR-006);
- hai khối AI cộng LlmGateway (ADR-007);
- gợi ý nằm trong MenuCatalog hoặc Ordering (ADR-008);
- dùng sự kiện ngược để tránh vòng lặp (ADR-009);
- đặt mọi kiểm tra quyền ở ApiLayer, hoặc mỗi khối tự giữ bảng quyền riêng (ADR-010);
- tách tiến trình hoặc cơ sở dữ liệu theo khối (ADR-011).

## Assumptions & Open Questions

- [assumption] "Nhân viên duyệt yêu cầu hủy" ở Q8 được hiểu là bếp duyệt, theo Q7 ("cần duyệt từ bếp"). Tóm tắt đã xác nhận cách hiểu này.
- [assumption] Khi Checkout chọn Cancel cho một món đang có yêu cầu hủy chờ, món bị hủy ngay và yêu cầu được đóng với quyết định "superseded by checkout".
- [assumption] `traceability.json` ghi khối chính trước, rồi tới các khối phụ, cho những story chạm nhiều khối (review R-06).
