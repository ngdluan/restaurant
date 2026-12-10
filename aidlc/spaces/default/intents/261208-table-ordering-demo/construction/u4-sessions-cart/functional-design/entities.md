# Entities — U4 `u4-sessions-cart`

U4 hoàn thiện phiên, QR mời, giỏ chung và yêu cầu hủy món. Hầu hết bảng đã do U1 tạo (xem `construction/u1-walking-skeleton/functional-design/entities.md`; chủ sở hữu theo `components.md`: TableSessions, SharedCart, KitchenWorkflow). Tài liệu này chỉ ghi **phần U4 thêm hoặc đổi**; thực thể nào U4 không đổi cột thì chỉ ghi lại ràng buộc và quy tắc mới (để người đọc không phải mở U1). Phạm vi lấy từ `unit-of-work.md` (U4), `stories.md` (US2.2, US2.3, US3.1, US3.2, US3.3, US3.4), `requirements.md` (FR3, FR4, FR5.6, FR5.7, FR7.5), ADR-003, ADR-004 và câu trả lời Q1–Q6 ở `functional-design-questions.md`.

```yaml
entities:
  - name: Cart
    owner: SharedCart
    description: Giỏ chung, một giỏ cho mỗi phiên (U1 tạo). U4 không đổi cột; U4 chốt ngữ nghĩa của `version` để từ chối gửi đơn khi giỏ đã đổi (FR4.10).
    attributes:
      - { name: cartId, type: id, required: true, unique: true }
      - { name: sessionId, type: id, required: true, unique: true, references: "TableSession" }
      - { name: version, type: integer, required: true, default: 0, min: 0, constraints: "tăng đúng 1 ở mỗi thay đổi nội dung giỏ (thêm, sửa có đổi giá trị, xóa dòng, làm trống khi gửi đơn) và trong cùng giao dịch ghi với thay đổi đó (BR20.1); sửa mà không đổi giá trị thì không tăng" }
      - { name: updatedAt, type: instant, required: true }
    constraints:
      - "Không có giới hạn số dòng của một giỏ (Q4, BR20.9)"
      - "version là bộ đếm tăng dần, không bao giờ giảm hay đặt lại, kể cả khi giỏ được làm trống"
    relationships:
      - { to: TableSession, cardinality: "1..1", direction: belongs-to }
      - { to: CartLine, cardinality: "1..N", direction: owns }

  - name: CartLine
    owner: SharedCart
    description: Một dòng của giỏ chung. U1 đã có đủ cột, trong đó thiết bị hoặc nhân viên thêm dòng (`addedByKind`, `addedById`). U4 bỏ việc gộp dòng cùng món (Q5), thêm thao tác xóa và đưa người thêm ra ngoài giao diện dưới dạng nhãn `addedBy`.
    attributes:
      - { name: cartLineId, type: id, required: true, unique: true, constraints: "ULID sinh ở máy chủ; không bao giờ dùng lại, nên dòng đã xóa hay đã gửi không thể bị nhầm với dòng mới (BR20.5)" }
      - { name: cartId, type: id, required: true, references: "Cart" }
      - { name: dishId, type: id, required: true, references: "Dish" }
      - { name: quantity, type: integer, required: true, min: 1, max: 20, constraints: "tính riêng từng dòng (BR4.2 của U1); hai dòng cùng món không cộng dồn" }
      - { name: note, type: string, required: false, max: 200, constraints: "đã cắt khoảng trắng đầu cuối; rỗng lưu là null" }
      - { name: addedByKind, type: enum, required: true, allowed: [device, staff], constraints: "đặt lúc tạo dòng, không đổi khi PATCH (BR20.7)" }
      - { name: addedById, type: id, required: true, constraints: "guestDeviceId hoặc staffAccountId; không bao giờ gửi ra ngoài thô" }
      - { name: updatedAt, type: instant, required: true }
    constraints:
      - "KHÔNG có ràng buộc duy nhất trên (cartId, dishId, note): cùng món thêm hai lần là hai dòng riêng, mỗi dòng giữ thiết bị của nó (Q5, BR20.8)"
      - "Dòng thuộc đúng một giỏ; mọi thao tác tìm dòng theo cả cartLineId lẫn cartId của phiên trong đường dẫn (BR20.11)"
    relationships:
      - { to: Cart, cardinality: "N..1", direction: belongs-to }
      - { to: Dish, cardinality: "N..1", direction: references }

  - name: CancelRequest
    owner: KitchenWorkflow
    description: Yêu cầu hủy một món Cooking hoặc Ready (ADR-003). U1 tạo bảng; U4 ghi yêu cầu (requestCancel) và rút lại (withdrawCancel); U5 quyết định (decideCancel) và đóng "expired" hoặc "superseded". U4 thêm cột ghi chú và giá trị quyết định "withdrawn".
    attributes:
      - { name: cancelRequestId, type: id, required: true, unique: true }
      - { name: orderItemId, type: id, required: true, references: "OrderItem" }
      - { name: requestedByKind, type: enum, required: true, allowed: [device, staff] }
      - { name: requestedById, type: id, required: true, constraints: "guestDeviceId hoặc staffAccountId; người gửi duy nhất được rút lại ngoài nhân viên (BR21.8)" }
      - { name: requestedAt, type: instant, required: true }
      - { name: note, type: string, required: false, max: 200, constraints: "CỘT MỚI của U4 (Q2): ghi chú tùy chọn của người gửi; đã cắt khoảng trắng đầu cuối, rỗng lưu null; bếp, nhân viên và các thiết bị của phiên thấy (BR21.7)" }
      - { name: decision, type: enum, required: false, allowed: [approved, rejected, expired, superseded, withdrawn], constraints: "rỗng nghĩa là đang chờ; GIÁ TRỊ MỚI withdrawn (Q3) do U4 ghi, các giá trị còn lại do U5 hoặc Checkout ghi; đã có giá trị thì không đổi nữa (BR21.9)" }
      - { name: decidedBy, type: id, required: false, constraints: "người rút lại (withdrawn), người duyệt (approved, rejected); rỗng khi expired hay superseded do hệ thống đóng" }
      - { name: decidedAt, type: instant, required: false }
    constraints:
      - "Tối đa một CancelRequest có decision rỗng cho mỗi orderItemId (chỉ mục duy nhất từng phần của U1); vi phạm chỉ mục này được đổi thành CANCEL_ALREADY_REQUESTED (BR21.3)"
      - "ItemProgress.cancelRequested = true khi và chỉ khi món có đúng một CancelRequest đang chờ (BR21.9); mọi chỗ làm đổi một trong hai vế phải đổi cả hai trong cùng giao dịch"
      - "Mỗi lần gửi tạo một dòng mới; yêu cầu đã đóng không mở lại, và sau khi đóng món được gửi yêu cầu mới (BR21.4)"
    relationships:
      - { to: OrderItem, cardinality: "N..1", direction: belongs-to }

  - name: ItemProgress
    owner: KitchenWorkflow
    description: U1 đã có đủ cột, kể cả cờ `cancelRequested`. U4 không đổi cột; U4 chỉ ghi cờ này cùng với CancelRequest và định nghĩa rằng thay đổi cờ KHÔNG tăng `version` của món.
    attributes:
      - { name: cancelRequested, type: boolean, required: true, default: false, constraints: "bật khi có yêu cầu chờ, tắt khi yêu cầu đóng bởi bất kỳ quyết định nào; không tăng ItemProgress.version (BR21.5)" }
    constraints:
      - "Cờ chỉ bật được khi status ∈ {Cooking, Ready} lúc yêu cầu được tạo; sau đó status đổi (Cooking sang Ready, Remake) thì yêu cầu vẫn còn (ADR-003); món sang Served hoặc Cancelled thì yêu cầu phải đóng (U5, BR21.9)"

  - name: JoinCode
    owner: TableSessions
    description: Mã QR (U1 tạo). U4 không đổi cột; U4 mở việc tạo mã cho thiết bị của phiên và chốt các tình huống tranh chấp, nhận lại thiết bị, xem trước liên kết.
    attributes:
      - { name: createdByKind, type: enum, required: true, allowed: [staff, device], constraints: "device khi khách tạo mã mời ở C7 (BR19.1)" }
      - { name: usedAt, type: instant, required: false, constraints: "chỉ đặt bằng cập nhật có điều kiện usedAt IS NULL ở POST /join; GET và HEAD không bao giờ đặt (BR19.3, BR19.5)" }
    constraints:
      - "Tạo mã mới không đặt invalidatedAt cho mã cũ; invalidatedAt chỉ đặt khi phiên đóng (BR19.2)"
      - "Không có giới hạn số mã chưa dùng của một phiên: mỗi mã sống 15 phút nên rủi ro đã bị chặn (Q6, BR19.7)"

  - name: GuestDevice
    owner: TableSessions
    description: Thiết bị khách (U1 tạo). U4 không đổi cột; U4 bỏ mọi giới hạn số thiết bị (Q6) và suy ra nhãn hiển thị "Guest N" để ghi người thêm dòng giỏ và người gửi yêu cầu hủy.
    attributes:
      - { name: guestDeviceId, type: id, required: true, unique: true }
      - { name: joinedAt, type: instant, required: true, constraints: "cùng guestDeviceId xác định số thứ tự N của nhãn (BR20.7)" }
    constraints:
      - "Không giới hạn số thiết bị trong một phiên (Q6, BR19.7)"
      - "Nhãn 'Guest N' là dữ liệu dẫn xuất, không có cột: N là thứ tự (từ 1) của thiết bị trong phiên khi sắp theo (joinedAt, guestDeviceId) trên mọi dòng GuestDevice của phiên, kể cả thiết bị đã rời; vì dòng không bị xóa nên nhãn không đổi theo thời gian"

  - name: AddedByView
    owner: SharedCart
    description: Dạng đọc của người thêm dòng giỏ, dẫn xuất từ CartLine và GuestDevice hoặc StaffAccount (không có bảng). Là trường `addedBy` của Cart ở hợp đồng.
    attributes:
      - { name: kind, type: enum, required: true, allowed: [device, staff] }
      - { name: label, type: string, required: true, constraints: "device: 'Guest N' (BR20.7); staff: tên vai trò chung 'Waiter' hoặc 'Manager' (không phải displayName, vì giỏ phát cho mọi thiết bị khách); không bao giờ là id" }

  - name: PendingCancelInfo
    owner: KitchenWorkflow
    description: Dạng đọc của yêu cầu hủy đang chờ, gắn vào OrderItemView (trường tùy chọn mới `cancelRequest`) để K1, W1, M1 và C4 vẽ được mà không phải gọi thêm. Tên khác với kiểu `CancelRequestView` đã có trong `packages/contracts/src/actor.ts` (kiểu đó mang requestedById thô, chỉ dùng trong tiến trình và không được ra client). Cùng với `lastCancelDecision` và `cancelRevision` là dữ liệu dẫn xuất từ CancelRequest.
    attributes:
      - { name: cancelRequestId, type: id, required: true }
      - { name: requestedByLabel, type: string, required: true, constraints: "device: 'Guest N'; staff: tên vai trò chung 'Waiter' hoặc 'Manager' (SuperAdmin hiện là 'Manager'), không phải displayName vì sự kiện phát cho mọi thiết bị của phiên" }
      - { name: requestedAt, type: instant, required: true }
      - { name: note, type: string, required: false, max: 200 }
    constraints:
      - "Chỉ có khi item.cancelRequested = true. Client xác định yêu cầu là của mình bằng cách so requestedByLabel với deviceLabel đã lưu từ lúc vào phiên (BR20.7, BR22.4); không có trường 'mine' vì dữ liệu phát chung cho mọi thiết bị"
      - "OrderItemView.lastCancelDecision = decision của yêu cầu mới nhất của món nếu đã đóng với giá trị rejected hoặc withdrawn, ngược lại null; về null ngay khi có yêu cầu mới (BR21.9)"
      - "OrderItemView.cancelRevision = số yêu cầu đã tạo + số yêu cầu đã đóng của món (mặc định 0); dùng cùng version để so sánh hai bản của một món (BR21.5, BR22.7)"
```

## Tóm tắt

- **Cột mới:** chỉ `CancelRequest.note` (nullable, tối đa 200). Giá trị enum mới `withdrawn` của `CancelRequest.decision` chỉ đổi kiểu ở lớp ứng dụng (cột là văn bản, U1 không đặt ràng buộc CHECK nên bảng không đổi).
- **Không đổi cấu trúc:** `Cart`, `CartLine`, `ItemProgress`, `JoinCode`, `GuestDevice`. Các thay đổi của U4 ở những bảng này là ràng buộc và hành vi (gỡ việc gộp dòng, không giới hạn số dòng và số thiết bị, nhãn dẫn xuất).
- **Dữ liệu dẫn xuất, không có bảng:** `AddedByView` (nhãn người thêm), `PendingCancelInfo`, `lastCancelDecision` và `cancelRevision` trên `OrderItemView`. Chúng được thêm vào hợp đồng dưới dạng **trường tùy chọn** (xem `functional-spec.md`, "Thay đổi hợp đồng và mã dùng chung").
- **Số đếm ở kênh `staff`:** `SessionSummary.pendingCancelRequests` (U1 đang để cứng 0 ở `packages/core/src/index.ts`) phải là số CancelRequest đang chờ của phiên (BR21.10).

## Migration của U4

Theo thông lệ của U2 và U3 (sao lưu SQLite trước khi chạy migration, file SQL do `drizzle-kit generate` sinh):

1. Một file SQL: `ALTER TABLE cancel_request ADD COLUMN note TEXT` (cho phép null). Không có dữ liệu để điền lại vì chưa có yêu cầu hủy nào được ghi ở U1.
2. Không thêm chỉ mục hay ràng buộc mới; chỉ mục duy nhất từng phần `cancel_request_one_pending` của U1 giữ nguyên và là chốt cuối của BR21.3.
3. Lược đồ TypeScript: thêm `note` và thêm `withdrawn` vào `enum` của `decision` ở `packages/db/src/schema/kitchen-workflow.ts`.
4. Dữ liệu mẫu (`seed`) không cần đổi: không có yêu cầu hủy mẫu.
