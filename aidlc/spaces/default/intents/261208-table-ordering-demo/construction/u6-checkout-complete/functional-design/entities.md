# Entities — U6 `u6-checkout-complete`

U6 mở rộng khối Checkout đã có ở U1 (`packages/core/src/checkout/index.ts`, bảng `checkout_record`) và làm đầy hai đường của KitchenWorkflow mà U4/U5 chừa lại cho U6 (cờ `takeAway`, hàm C14 `applyCheckoutDecisions`). **Không thêm bảng, không thêm cột, không migration:** cột `checkout_record.item_decisions` (JSON, mặc định `[]`) và cột `item_progress.take_away` (mặc định `false`) đã có từ U1. Phạm vi lấy từ `unit-of-work.md` (U6), `stories.md` (US6.1, US6.2), `requirements.md` (FR8.1–FR8.7, FR5.7, FR6.3, NFR4, NFR5) và hợp đồng C6, C14 trong `contract-summary.md`.

```yaml
entities:
  - name: CheckoutRecord
    owner: Checkout
    description: Bản ghi một lần checkout của một phiên (U1). U6 bắt đầu ghi `itemDecisions` (trước đây luôn rỗng). Mỗi phiên tối đa một bản ghi (ràng buộc `UNIQUE(session_id)` có từ U1, là chốt chặn cuối cho hai quản lý bấm cùng lúc).
    attributes:
      - { name: checkoutId, type: id, required: true, constraints: "ULID" }
      - { name: sessionId, type: id, required: true, constraints: "UNIQUE; tham chiếu TableSession" }
      - { name: total, type: money, required: true, min: 0, constraints: "Σ giá chốt × số lượng của món chưa Cancelled, sau khi áp lựa chọn Cancel (BR38.3); không thuế, không phí" }
      - { name: paymentMethod, type: enum, required: true, allowed: ["Cash at counter"] }
      - { name: checkedOutAt, type: instant, required: true, constraints: "theo Clock" }
      - { name: checkedOutBy, type: id, required: true, constraints: "Manager hoặc SuperAdmin (BR8.1)" }
      - { name: itemDecisions, type: json, required: true, constraints: "mảng CheckoutItemDecision, thứ tự theo orderedAt; rỗng khi mọi món đã Served hoặc phiên chưa có đơn (BR40.6)" }
  - name: CheckoutItemDecision
    owner: Checkout
    description: Ảnh chụp một lựa chọn của quản lý cho một món chưa phục vụ, lưu trong `itemDecisions`. Không phải bảng riêng; chỉ để truy vết và đối chiếu tiền.
    attributes:
      - { name: orderItemId, type: id, required: true }
      - { name: choice, type: enum, required: true, allowed: [takeAway, cancel], constraints: "wait không bao giờ được ghi vì wait hủy cả lượt (BR40.4)" }
      - { name: statusAtCheckout, type: enum, required: true, allowed: [New, Cooking, Ready] }
      - { name: dishName, type: string, required: true, constraints: "chữ chốt lúc đặt" }
      - { name: quantity, type: integer, required: true, min: 1 }
      - { name: unitPrice, type: money, required: true, constraints: "giá chốt; Cancel không cộng vào total" }
  - name: ItemProgress (đổi)
    owner: KitchenWorkflow
    description: U6 là bên đặt cờ `takeAway` (U5 chỉ đọc và đặt thẳng trong dữ liệu mẫu) và là bên hủy món do checkout.
    attributes:
      - { name: takeAway, type: boolean, required: true, constraints: "chỉ checkout đặt thành true, một chiều; không có đường tắt về false (BR40.1)" }
      - { name: status, type: enum, required: true, allowed: [New, Cooking, Ready, Served, Cancelled], constraints: "Cancel do checkout chuyển món New/Cooking/Ready sang Cancelled, bỏ qua duyệt (BR40.2)" }
      - { name: version, type: integer, required: true, constraints: "tăng khi đặt takeAway và khi Cancelled để bản sự kiện luôn mới hơn bản ở client (BR22.7)" }
  - name: CancelRequest (đổi)
    owner: KitchenWorkflow
    description: Yêu cầu hủy đang chờ của phiên được checkout đóng với `decision = superseded` (U4 đã khai báo giá trị; U6 là bên dùng).
    attributes:
      - { name: decision, type: enum, required: false, allowed: [approved, rejected, expired, superseded, withdrawn, closed], constraints: "checkout đóng bằng superseded; closed chỉ còn là đường phòng thủ BR22.6" }
  - name: TableSession (đổi)
    owner: TableSessions
    description: Checkout gọi `closeSession` (U1) trong cùng giao dịch; U6 không đổi hàm này, chỉ dựa vào hành vi đã có.
    attributes:
      - { name: status, type: enum, required: true, allowed: [open, closed], constraints: "open -> closed một chiều; phiên mới phải mở bằng QR mới (FR3.7)" }
      - { name: closedAt, type: instant, required: false }
```

## Kiểu hợp đồng U6 thêm hoặc đổi (`packages/contracts/src/schemas.ts`, `errors.ts`)

| Kiểu | Hình dạng | Ghi chú |
|---|---|---|
| `CheckoutChoice` | `"takeAway" \| "cancel" \| "wait"` | Khớp enum trong hợp đồng C6 |
| `CheckoutDecision` | `{ orderItemId: string, choice: CheckoutChoice }` | Một món một quyết định |
| `CheckoutBody` (đổi) | `{ fingerprint, expectedTotal?: Money, decisions?: CheckoutDecision[] }` | `decisions` và `expectedTotal` tùy chọn để bản U1 (mọi món đã Served) vẫn đúng; M3 mới luôn gửi cả hai (BR39.3) |
| `CheckoutPreview` (đổi) | thêm `unservedItemIds: string[]`; `canConfirm` là true khi phiên mở, kể cả còn món chưa phục vụ; `blockedReason` chỉ còn khác null khi phiên đã đóng | Thay cho cách chặn của U1 (BR38.1) |
| `ErrorCode` | không thêm mã; đổi câu mặc định của `CHECKOUT_WAIT` thành "Checkout cancelled. Some items are set to Wait." theo hợp đồng | Mã `ORDER_CHANGED`, `CHECKOUT_WAIT`, `CHECKOUT_FAILED`, `SESSION_CLOSED` đã có |
| `CheckoutResult` | không đổi | `{ checkoutId, total, paymentMethod }` |

Sự kiện SSE không thêm: `session.closed`, `item.changed`, `cancel.decided` đã có và đủ (BR44.1).

## Hàm liên khối (theo C14 trong `contract-summary.md`)

| Hàm | Bên có | Bên gọi | Việc |
|---|---|---|---|
| `KitchenWorkflow.applyCheckoutDecisions(tx, actor, sessionId, decisions)` | KitchenWorkflow (thân do U6 viết, chữ ký C14) | Checkout | Với mỗi lựa chọn: `takeAway` đặt cờ; `cancel` đóng yêu cầu chờ (superseded) rồi đưa món sang Cancelled; đóng nốt yêu cầu chờ còn lại của phiên (superseded) |
| `Checkout.preview`, `Checkout.confirm` | Checkout | ApiLayer | Mở rộng như BR38, BR39 |
| `TableSessions.closeSession` | TableSessions (U1) | Checkout | Không đổi: đóng phiên, vô hiệu mã, giảm bộ đếm bàn, phát `session.closed` |

Checkout không ghi vào `item_progress` trực tiếp; mọi thay đổi món đi qua KitchenWorkflow (ranh giới khối).
