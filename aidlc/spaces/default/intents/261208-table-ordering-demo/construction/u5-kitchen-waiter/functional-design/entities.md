# Entities — U5 `u5-kitchen-waiter`

U5 hoàn thiện bếp (K1) và phục vụ (W1): lùi trạng thái, Remake, quyết định yêu cầu hủy, đặt hộ. U5 **không thêm bảng, không thêm cột, không có migration**: `item_progress` và `cancel_request` do U1 tạo và U4 hoàn thiện (xem `construction/u4-sessions-cart/functional-design/entities.md`). Tài liệu này chỉ ghi phần U5 **dùng thêm hoặc đổi nghĩa**, các kiểu hợp đồng U5 thêm và trạng thái chỉ có ở máy khách. Chủ sở hữu theo `components.md`: KitchenWorkflow (ItemProgress, CancelRequest), Ordering (Order, OrderItem), MenuCatalog (Dish.soldOut, U3). Phạm vi lấy từ `unit-of-work.md` (U5), `stories.md` (US4.1 phần bếp và duyệt hủy, US4.2, US4.3, US5.1, US5.2, US5.3), `requirements.md` (FR5.1–FR5.7, FR7.1–FR7.6) và mục "U5 nhận gì từ U4" của U4.

```yaml
entities:
  - name: ItemProgress
    owner: KitchenWorkflow
    description: Trạng thái từng món (U1). U5 thêm hai hành vi ghi, cả hai đi qua cùng một hàm `transition` có cập nhật có điều kiện (status, version) của U1 (BR6.2).
    attributes:
      - { name: status, type: enum, required: true, allowed: [New, Cooking, Ready, Served, Cancelled], constraints: "U5 thêm cạnh lùi Served->Ready, Ready->Cooking, Cooking->New (BR23.1), cạnh Remake Ready|Served->Cooking (BR23.3) và cạnh Cooking|Ready->Cancelled do bếp duyệt (BR24.2). Cancelled là trạng thái cuối" }
      - { name: version, type: integer, required: true, min: 1, constraints: "tăng đúng 1 ở mỗi đổi trạng thái của U5; Reject, expired không đổi version (BR21.5)" }
      - { name: remakeCount, type: integer, required: true, default: 0, min: 0, constraints: "Remake tăng 1 trong cùng cập nhật với status và version (BR23.3); lùi một bước không đổi; không bao giờ giảm" }
      - { name: takeAway, type: boolean, required: true, default: false, constraints: "U6 đặt. U5 chỉ đọc: món Take away vẫn lùi và Remake được sau checkout (BR23.5) và vẫn hiện trên K1 sau khi lùi về New (BR23.8)" }
      - { name: cancelRequested, type: boolean, required: true, default: false, constraints: "bất biến của U4 (BR21.9): bật khi có đúng một CancelRequest chờ. U5 tắt qua `closeCancelRequest` ở mọi đường quyết định, và khi lùi Cooking->New (BR23.6)" }
      - { name: statusChangedAt, type: instant, required: true, constraints: "đặt lại ở mỗi đổi trạng thái; quyết định cột Served của ngày hiện tại giờ Việt Nam (BR6.4)" }
    constraints:
      - "Mọi lệnh của U5 mang (expectedStatus, version) mà người bấm đang thấy; lệch thì STATUS_CONFLICT kèm `details.item` (FR5.6, BR6.2)"
      - "Món của phiên đã đóng vẫn đổi trạng thái được (FR5.7); chỉ các lệnh hủy bị chặn bởi phiên đóng"
    relationships:
      - { to: OrderItem, cardinality: "1..1", direction: tracks }
      - { to: CancelRequest, cardinality: "1..N", direction: owns }

  - name: CancelRequest
    owner: KitchenWorkflow
    description: Yêu cầu hủy món Cooking hoặc Ready (U4 tạo). U5 là bên duy nhất ghi ba quyết định `approved`, `rejected` và `expired` ở thời điểm quyết định; `withdrawn` do U4, `superseded` và `closed` do U6/checkout.
    attributes:
      - { name: decision, type: enum, required: false, allowed: [approved, rejected, expired, superseded, withdrawn, closed], constraints: "null = đang chờ. Chỉ đổi bằng `closeCancelRequest` (cập nhật có điều kiện `decision IS NULL`); không bao giờ đổi lại một quyết định" }
      - { name: decidedBy, type: id, required: false, constraints: "staffAccountId của Bếp khi approved hoặc rejected; null khi expired" }
      - { name: decidedAt, type: instant, required: false }
    constraints:
      - "Chỉ vai trò Kitchen đóng bằng approved hoặc rejected (BR24.1). Manager, Waiter, SuperAdmin và khách bị FORBIDDEN"
      - "Không có thay đổi lược đồ: cột và enum đã có từ U1 và U4"
    relationships:
      - { to: ItemProgress, cardinality: "N..1", direction: belongs-to }

  - name: OrderItem
    owner: Ordering
    description: Dòng món đã đặt (U1). U5 dùng khi nhân viên đặt hộ.
    attributes:
      - { name: placedByLabel, type: string, required: true, constraints: "đơn của khách: 'by guest'; đơn nhân viên đặt hộ: `displayName` của nhân viên (đã có ở `ordering/index.ts`). K1 hiện tên này (AC5.1.2). Xem Điểm cần xác nhận (i) 2" }
    relationships:
      - { to: ItemProgress, cardinality: "1..1", direction: tracked-by }

  - name: Dish
    owner: MenuCatalog
    description: U5 chỉ gọi `setAvailability` của U3 từ W1; không đổi cột.
    attributes:
      - { name: soldOut, type: boolean, required: true, constraints: "Waiter, Manager, SuperAdmin bật hoặc tắt; Kitchen bị từ chối (AC5.2.4). Phát `dish.availability_changed`" }
```

## Kiểu hợp đồng U5 thêm (`packages/contracts`)

Chỉ thêm, không đổi tên hay đổi nghĩa cái đã có.

| Kiểu | Nội dung | Dùng ở |
|---|---|---|
| `CancelDecisionBody` | `{ decision: "approved" \| "rejected", version: integer }` (BR24.8) | `POST /cancel-requests/{id}/decision` |
| `DecideCancelFn` (đã có chữ ký từ U1) | `(tx, actor, cancelRequestId, { decision, version }) -> { decision: approved \| rejected \| expired, item }` | thân hàm do U5 viết |
| `RevertFn`, `RemakeFn` | `(tx, actor, orderItemId, ItemCommand) -> OrderItemView` | `KitchenWorkflow.revert`, `KitchenWorkflow.remake` |
| Route | `POST /items/{orderItemId}/revert`, `POST /items/{orderItemId}/remake`, `POST /cancel-requests/{cancelRequestId}/decision` (đã nằm trong `contract-summary.md`, x-owner U5) | K1, W1 |
| `BODY_LIMITS` | thêm 8 KB cho ba route trên (NFR6.31 ở bước sau) | ApiLayer |

Không thêm mã lỗi: `STATUS_CONFLICT`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `CANCEL_REQUEST_CLOSED`, `SESSION_CLOSED` đủ. Không thêm sự kiện SSE: dùng `item.changed`, `cancel.decided` (U4 đã phát `cancel.requested`).

## Trạng thái chỉ có ở máy khách (không lưu)

| Tên | Chủ | Nội dung | Ghi chú |
|---|---|---|---|
| `OrderingFor` | W1 và C1/C3 chế độ nhân viên | `{ sessionId, label, tableName }` của phiên đang đặt hộ | Giữ trong bộ nhớ và `sessionStorage` của tab; `[Change]` đổi; hết hiệu lực khi phiên đóng (BR26.9). Không bao giờ gửi cho máy chủ như danh tính: máy chủ lấy người đặt từ cookie nhân viên |
| `DragPayload` | K1 | `{ kind: ticket \| item, orderId, orderItemIds[], fromColumn }` | Chỉ sống trong lúc kéo; thả đúng cột kế tiếp thì gọi `advance` cho từng món (BR26.2) |
| `ItemActionState` | K1, W1 | `{ busyItemId?, errorByItem: Record<orderItemId, string> }` | Lỗi tại chỗ trên dòng món, tự xóa sau 5 giây (BR26.4) |

## Sơ đồ (suy từ `entities.md` của U4)

```mermaid
erDiagram
    OrderItem ||--|| ItemProgress : tracks
    ItemProgress ||--o{ CancelRequest : owns
    Dish ||..o{ OrderItem : orderedAs
```

Văn bản thay thế: mỗi OrderItem có đúng một ItemProgress; ItemProgress có nhiều CancelRequest (tối đa một đang chờ); Dish được tham chiếu bởi OrderItem.

## Migration của U5

Không có. `bun run db:migrate` chạy lại không đổi gì (NFR14.21). Cột `remake_count`, `take_away`, `cancel_requested` và bảng `cancel_request` đã có.
