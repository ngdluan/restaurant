# Frontend Components — U5 `u5-kitchen-waiter`

Các màn của U5 trên `apps/web`, phía nhân viên: K1 đầy đủ, W1 đầy đủ và chế độ đặt hộ trên C1/C3. Dùng lại `packages/ui` (Button, Card, Banner, Badge, StatusBadge, Input), `ConnectionBanner`, `useRealtime`, `mergeItem`/`regroup` (U4), thành phần QR của M2 và `DishCard`, `CartView` của U1/U4. Hành vi ở `rules.md` (BR23–BR26); mockup K1, W1 ở `inception/refined-mockups/mockups.md`. Chưa có `@dnd-kit` trong repo: Code Generation thêm `@dnd-kit/core`.

## Cây thành phần

- `/_staff/k1` — `KitchenScreen` (file `_staff.k1.tsx`, hiện 112 dòng; tách thành phần sang `components/kitchen/`)
  - `ConnectionBanner`, chỉ báo "Live" hoặc "Reconnecting..." có chữ.
  - `ReadOnlyBanner` (Quản lý, Super admin, AC4.1.6).
  - `KitchenBoard`: `DndContext` với `PointerSensor` (kéo 8 px mới bắt đầu), `TouchSensor` (giữ ngắn) và `KeyboardSensor`; chỉ bật khi vai trò Kitchen.
    - `BoardColumn` ×4 (`useDroppable`): New, Cooking, Ready, "Served today" (thu gọn, chỉ đọc); chỉ cột kế tiếp của thứ đang kéo sáng lên.
      - `TicketCard` (`useDraggable`): bàn/phiên 24 px, giờ, `placedByLabel`, vòng sáng 5 giây khi mới (thông báo `aria-live` "New order <label>"), nút `AllButton`.
        - `ItemRow` (`useDraggable`): tên × số lượng 20 px, ghi chú, `StatusBadge`, nhãn TAKE AWAY, "Remade ×N", nút bước kế, `ItemMenu`.
        - `CancelRequestRow`: "Cancel requested", `requestedByLabel`, ghi chú, giờ; `ApproveButton` và `RejectButton` (chỉ Kitchen); dòng `lastCancelDecision`.
        - `ItemErrorLine`: lỗi tại chỗ 5 giây.
  - `ItemMenu` (`..`): "Back one step", "Remake" theo BR23.
  - `DecisionDialog`: xác nhận Approve hoặc Reject.
- `/_staff/w1` — `ServiceScreen` (file `_staff.w1.tsx`, hiện 38 dòng)
  - `ConnectionBanner`; `Tabs`: "Ready to serve (N)", "Sessions".
  - `ReadyList` → `ReadyRow`: bàn/phiên, giờ, tên × số lượng, nhãn Cancel requested, nút "Mark served".
  - `SessionList` → `SessionRow`: bàn, nhãn phiên, số đơn, `Badge` đếm theo trạng thái (đã có), huy hiệu "Cancel requested (N)", `SessionMenu` (`...`).
    - `SessionMenu`: "Order for guest", "Invite QR", "Mark sold out".
    - `SessionDetail` (mở ra): `SessionItemRow` với `ItemActions` (BR25.1, BR23.1); `CancelDialog`, `RequestCancelDialog` (ghi chú ≤ 200, đếm ký tự), `WithdrawButton`, `RemakeButton`.
    - `InviteQrDialog`: dùng `QrPanel` và đếm ngược của M2.
    - `SoldOutDialog`: danh sách món có `Switch`, tìm theo tên không dấu (dùng lại hàm chuẩn hóa của C1w).
- `/_guest/c1`, `/_guest/c3` ở chế độ nhân viên (route `_staff` hoặc cờ `OrderingFor`)
  - `OrderingForBar` (sticky, `Banner` info): "Ordering for <bàn - phiên>" và `[Change]`; `SessionPickerDialog` liệt kê phiên mở.
  - C3 gửi đơn: dùng `SendConfirmDialog` của U4; lỗi `SESSION_CLOSED` thành `ClosedNotice` "This session is closed" với nút "Back to W1".

## Trạng thái và thao tác

| Trạng thái | Nguồn | Ghi chú |
|---|---|---|
| Bảng bếp | `useRealtime(["kitchen"])` → `KitchenChannelState.tickets` | Ghép bằng `regroup` và `mergeItem` (đã có); không tự ghép riêng |
| Ready, phiên | `useRealtime(["staff"])` → `readyItems`, `sessions` | Kênh `staff` tải lại ảnh chụp ở mỗi sự kiện (hành vi U1) |
| Món của phiên đang mở | `useRealtime(["staff", "session:<id>"])` | Chỉ đăng ký kênh phiên khi `SessionDetail` mở; bỏ khi đóng |
| `ItemActionState` | `useReducer` cục bộ | `busyItemId`, `errorByItem` tự xóa sau 5 giây |
| `DragPayload` | `DndContext` | Hủy khi mất kết nối |
| `OrderingFor` | context của chế độ nhân viên + `sessionStorage` | Hết hiệu lực khi phiên đóng |

## Nút theo vai trò và trạng thái món (BR23, BR24, BR25, BR26)

| Màn | Vai trò | Món New | Cooking | Ready | Served |
|---|---|---|---|---|---|
| K1 | Kitchen | Start cooking, `..`: không | Mark ready, `..`: Back to New | Mark served, `..`: Back to Cooking, Remake | `..`: Back to Ready, Remake |
| K1 | Manager, SuperAdmin | không nút | không nút | không nút | không nút |
| K1 yêu cầu chờ | Kitchen | | Approve, Reject | Approve, Reject | (không có yêu cầu) |
| W1 phiên | Waiter, Manager | Cancel item | Request cancel hoặc Withdraw | Request cancel hoặc Withdraw, Mark served (Waiter) | Back to Ready, Remake (Waiter) |

Quản lý ở W1 (nếu vào) có "Cancel item" và "Request cancel" nhưng không có Mark served, Back to Ready, Remake (BR6.5, bảng phân quyền).

## Xử lý lỗi và ghép sự kiện

- `STATUS_CONFLICT`, `CANCEL_REQUEST_CLOSED`: `ItemErrorLine` tại chỗ ("This item is already Cooking", "Request already approved"); ghép `details.item` bằng `mergeItem` (BR26.4). Không dùng banner chung.
- `FORBIDDEN`: "You don't have access" tại chỗ (bình thường chỉ xảy ra khi vai trò đổi giữa chừng; kênh sẽ đóng theo BR11.5).
- `SESSION_CLOSED` ở W1: dòng "This session is closed" trên món; phiên rời danh sách khi `staff` tải lại.
- `RATE_LIMITED`: "Too many actions, please wait" kèm `Retry-After`; "All →" dừng ở món đang gửi.
- Mất kết nối: `ConnectionBanner`, kéo thả đang dở bị hủy, nút vẫn bấm được (AC4.3.1).

## Kiểm tra form

- Ghi chú yêu cầu hủy: tối đa 200 ký tự, đếm ký tự, cắt khoảng trắng; kiểm ở máy chủ là chuẩn (BR21.7).
- `DecisionDialog` và `CancelDialog` không có ô nhập; nút mặc định là "Keep" (không phá hủy).

## Tích hợp API

| Việc | Route | Ghi chú |
|---|---|---|
| Chuyển, Mark served | `POST /items/{id}/advance` | có từ U1 |
| Lùi, Remake | `POST /items/{id}/revert`, `/remake` | U5 |
| Approve, Reject | `POST /cancel-requests/{id}/decision` | U5, thân `{ decision, version }` |
| Hủy món New | `POST /items/{id}/cancel` | U1 |
| Yêu cầu hủy, rút | `POST /items/{id}/cancel-requests`, `POST /cancel-requests/{id}/withdraw` | U4 |
| Sold out | `PATCH /dishes/{id}/availability` | U3; menu từ `GET /menu` |
| Mã mời | `POST /sessions/{id}/join-codes` | U1 |
| Đặt hộ | `/sessions/{id}/cart/*`, `/sessions/{id}/orders` | U1, U4; cookie nhân viên |

Mỗi lệnh ghi sinh `Idempotency-Key` mới (`crypto.randomUUID()`) cho mỗi lần bấm; "All →" dùng khóa riêng cho từng món.

## Trợ năng và bố cục

- K1 màn ngang (`xl`): bốn cột; dưới `xl` hai cột. Cỡ chữ 20 px tên món, 24 px bàn/phiên (đọc từ 2 m); nút ≥ 44 px.
- Kéo thả có đường bằng bàn phím (Space nhấc, mũi tên, Space thả, Esc hủy) và nút "All →", bước kế, `..` thay thế đầy đủ; thông báo `aria-live` cho thẻ mới, yêu cầu hủy mới và kết quả kéo.
- Trạng thái, "Cancel requested", "TAKE AWAY" đều có chữ, không chỉ màu. Ghi chú món, ghi chú hủy hiện dạng văn bản (không `dangerouslySetInnerHTML`).
- W1 dùng được trên điện thoại một tay (tab, menu `...`, hộp thoại gốc `<dialog>`).

## Ngoài phạm vi của U5

W2 đặt nhanh (hoãn, BR26.11); Take away và M3 (U6); gợi ý món (U7); trợ lý AI (U8); M1 huy hiệu (U4 đã làm); tài khoản và menu quản trị (U2, U3).
