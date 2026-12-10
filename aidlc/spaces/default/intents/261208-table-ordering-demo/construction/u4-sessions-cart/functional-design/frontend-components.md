# Frontend Components — U4 `u4-sessions-cart`

Các màn của U4 trên `apps/web`, phía khách: C1w (màn rộng, carousel), ô tìm món, C3 đầy đủ, C4 đầy đủ, C7 (mời), C6 ba lý do, và trang "Start ordering" (`join.$code`). Dùng lại khối UI của U1, U2, U3 (`packages/ui`: Button, Card, Banner, Input, StatusBadge; `DishCard` của U3; thành phần QR của M2). Không có màn nhân viên mới; duy nhất một thay đổi nhỏ ở M1 (huy hiệu "Cancel requested", mục "M1 delta" bên dưới). W1 thuộc U5. Hành vi nằm ở `rules.md` (BR19–BR22); mockup ở `inception/refined-mockups/mockups.md` và `interaction-spec.md`.

## Cây thành phần

- `/_guest` — `GuestLayout` (có từ U1): thêm menu "..." ở header với "Invite someone" (mở C7) và "Session info".
  - `/_guest/c1` — `MenuScreen`
    - `SearchBox`: ô tìm, chuẩn hóa và lọc (BR22.1).
    - `CategoryTabs`: tab nhóm theo `sortOrder` (U3).
    - Dưới 768 px: `DishList` một cột (U1) và thanh "View cart" (U1).
    - Từ 768 px: `WideMenuLayout` (C1w, BR22.2)
      - `DishCarousel`: trang món, nút `<` `>`, số trang, vuốt, phím mũi tên.
      - `SidePanel` (cột phải 360 hoặc 400 px): `CartView` (C3 nhúng) trên, `HistoryView` (C4 nhúng) dưới.
  - `/_guest/c3` — `CartScreen` = `CartView`
    - `CartLineRow`: tên, "[-] n [+]", ghi chú, `AddedByLabel`, nút xóa, thành tiền, trạng thái "No longer available".
    - `SendBar`: tổng, nút Send, cảnh báo tại chỗ.
    - `SendConfirmDialog`: "Send N items to the kitchen?", đóng băng `cartVersion`.
    - `RemoveLineDialog`: "Remove <dish> from the order?" khi bấm "-" ở số lượng 1.
  - `/_guest/c4` — `OrdersScreen` = `HistoryView`
    - `HistoryRow`: giờ đặt, tên × số lượng, ghi chú, `StatusBadge`, các nút và thông báo theo trạng thái.
    - `CancelDialog` (món New): "Cancel <dish> x<n>?".
    - `RequestCancelDialog` (món Cooking hoặc Ready): ô ghi chú tùy chọn với bộ đếm 200 ký tự.
    - `WithdrawButton` và `CancelNotice` ("Cancel requested", "Cancel rejected by kitchen", "Cancel request withdrawn").
    - `SubtotalBar` (U1).
  - `/_guest/c7` — `InviteScreen`: `QrPanel`, đếm ngược, "New code".
- `/join/$code` — `JoinScreen` (có từ U1): chuyển C6 theo lý do.
- `/c6` — `ClosedScreen` (có từ U1): nhận `reason`.

## Trạng thái và thao tác

| Thành phần | Trạng thái | Thao tác |
|---|---|---|
| `SearchBox` | chuỗi truy vấn; truy vấn đã chuẩn hóa (trễ 150 ms) | gõ lọc danh sách; "x" xóa; không gọi máy chủ |
| `DishCarousel` | trang hiện tại, danh sách món đã lọc, kích thước trang (4 hoặc 6) | `<` `>`, vuốt (≥ 50 px), phím trái phải; đưa về trang 1 khi bộ lọc đổi; kẹp trang khi danh sách ngắn lại |
| `CartView` | giỏ từ kênh session (`cart.lines`, `version`); dòng đang sửa; lỗi theo dòng; tập `dishIds` không bán được; trạng thái gửi | PATCH khi bấm `[-]`, `[+]` hoặc rời ô ghi chú; DELETE; mở hộp Send |
| `SendConfirmDialog` | `frozenVersion`, `frozenCount`, đang gửi | Send gửi `cartVersion = frozenVersion`; mỗi lần xác nhận một `Idempotency-Key` mới, giữ lại chỉ khi lỗi mạng (BR20.3, BR22.3) |
| `HistoryRow` | món (`OrderItemView`); đang gửi; lỗi tại dòng | theo bảng "Nút theo trạng thái món" dưới đây |
| `RequestCancelDialog` | ghi chú, số ký tự, đang gửi | "Send request" gọi `requestCancel`; "Keep item" đóng; mỗi lần xác nhận một khóa mới |
| `InviteScreen` | `joinUrl`, `expiresAt`, giây còn lại, trạng thái (loading, ready, expired, closed, error) | mở màn gọi tạo mã; "New code" tạo mã mới; không hủy mã cũ |
| `JoinScreen` | `JoinInfo`, đang gửi, hộp chuyển phiên | nút theo `alreadyInSession`; lỗi POST chuyển C6 theo mã lỗi |

Trạng thái giỏ, lịch sử và `deviceLabel` đến từ `useGuest()` (U1), nơi ghép ảnh chụp và sự kiện của kênh `session:<id>`. Các màn không giữ bản sao riêng của giỏ để tránh lệch.

## Nút theo trạng thái món (C4, BR22.4)

| Trạng thái món | Có yêu cầu chờ | Hiển thị |
|---|---|---|
| New | không áp dụng | nút "Cancel" (xác nhận rồi `cancelItem`) |
| Cooking hoặc Ready | không | nút "Request cancel" (hộp có ghi chú tùy chọn); không có nút hủy thẳng |
| Cooking hoặc Ready | có, do thiết bị này gửi | nhãn "Cancel requested", ghi chú, nút "Withdraw cancel request" |
| Cooking hoặc Ready | có, do thiết bị khác hoặc nhân viên gửi | nhãn "Cancel requested", "Requested by <nhãn>", ghi chú; không có nút |
| Served | không áp dụng | không có nút |
| Cancelled | không áp dụng | nhãn "Cancelled" gạch ngang, không tính tiền |

Thông báo dưới món, theo `lastCancelDecision`: `rejected` hiện "Cancel rejected by kitchen"; `withdrawn` hiện "Cancel request withdrawn". Thông báo mất khi có yêu cầu mới.

## Xử lý lỗi và ghép sự kiện

| Mã lỗi | Ở đâu | Hiển thị |
|---|---|---|
| `CART_CHANGED` | gửi đơn | thay giỏ bằng `details.cart`; cảnh báo "Cart changed, please review" trên nút Send; đóng hộp |
| `DISH_UNAVAILABLE` | thêm hoặc gửi | viền đỏ và "No longer available — remove to send" ở các dòng trong `details.dishIds`; Send tắt; nút "Remove unavailable items" |
| `CART_LINE_REMOVED` | PATCH hoặc DELETE | thông báo tại dòng "This item was removed by another device"; thay giỏ bằng `details.cart` |
| `STATUS_CONFLICT` | hủy hoặc yêu cầu hủy | thông điệp của máy chủ trên đúng dòng; vẽ lại món theo `details.item` |
| `CANCEL_ALREADY_REQUESTED` | yêu cầu hủy | "A cancel request is already pending for this item"; vẽ lại món |
| `CANCEL_REQUEST_CLOSED` | rút lại | vẽ lại món theo `details.item`, ẩn nút Withdraw |
| `SESSION_CLOSED` | mọi thao tác | xóa phiên ở máy khách và chuyển C6 với `reason=closed` (BR7.6 của U1) |
| `JOIN_CODE_USED`, `JOIN_CODE_EXPIRED`, `NOT_FOUND` | POST hoặc GET `/join` | chuyển C6 với `reason=used` hoặc `reason=invalid` (BR22.6) |

Ghép (`apps/web/src/realtime/merge.ts`): `cart.changed` nhận khi version ≥ version đang giữ (U1). Mọi món vào qua MỘT hàm `mergeItem` so cặp (version, cancelRevision) theo thứ tự từ điển (BR22.7). Các đường phải đi qua hàm này: `reduceSession` (`item.changed`, `order.placed`, `cancel.requested`, `cancel.decided`), `regroup` của K1 và W1, áp `details.item` của `STATUS_CONFLICT`, `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED`, và nạp History; sau đó tính lại tổng tạm tính. Khi kênh dùng ảnh chụp lúc nối lại, toàn bộ trạng thái được thay.

## M1 delta (BR22.8)

`_staff.m1.tsx`: mỗi thẻ phiên mở hiện huy hiệu "Cancel requested (N)" khi `pendingCancelRequests` > 0 (có chữ, không chỉ màu), liên kết tới m3 của phiên. Dữ liệu từ `GET /tables` (trường tùy chọn mới); M1 đăng ký kênh `staff` và nạp lại danh sách khi nhận `cancel.requested` hoặc `cancel.decided`. Không có nút mới ở M1.

## Nhãn và "You"

Nhãn người thêm dòng và người gửi yêu cầu là "Guest N" hoặc vai trò chung "Waiter", "Manager" (không `displayName`). "You" hiện khi nhãn trùng `deviceLabel` mà `join-store` lưu từ kết quả `POST /join` (BR20.7); thiếu `deviceLabel` thì chỉ không có chữ "You".

## Kiểm tra form (phía màn hình)

Màn hình chỉ báo sớm, quyết định cuối cùng là của máy chủ:

- Số lượng 1–20 (nút `[-]` ở 1 hỏi xóa dòng; `[+]` tắt ở 20); ghi chú dòng giỏ tối đa 200 ký tự (BR4.2).
- Ghi chú yêu cầu hủy tối đa 200 ký tự, tùy chọn, có bộ đếm "n/200"; vượt thì tắt nút "Send request" và báo ở ô (BR21.7).
- Ô tìm không giới hạn độ dài nhưng cắt khoảng trắng (BR22.1).
- Văn bản người dùng gõ (ghi chú dòng, ghi chú hủy) luôn hiển thị như văn bản thuần, không diễn giải HTML.

## Tích hợp API

| Màn | Gọi |
|---|---|
| C1, C1w | `GET /menu`; sự kiện `dish.availability_changed`; `POST /sessions/{id}/cart/lines` |
| C3 | `PATCH` và `DELETE /sessions/{id}/cart/lines/{lineId}`; `POST /sessions/{id}/orders`; sự kiện `cart.changed`, `order.placed` |
| C4 | `GET /sessions/{id}/history` (lần đầu); `POST /items/{id}/cancel`; `POST /items/{id}/cancel-requests`; `POST /cancel-requests/{id}/withdraw`; sự kiện `item.changed`, `cancel.requested`, `cancel.decided` |
| C7 | `POST /sessions/{id}/join-codes` |
| join và C6 | `GET /join/{code}`, `POST /join/{code}` |
| M1 | `GET /tables` (có `pendingCancelRequests`); kênh `staff` |

## Trợ năng và bố cục

- Vùng chạm của mọi nút và thẻ tối thiểu 44 px; thao tác được bằng bàn phím; trạng thái không chỉ thể hiện bằng màu: nhãn "Sold out", "Cancel requested", "No longer available" đều có chữ (NFR10, AC3.1.7).
- Carousel: điều khiển được bằng nút `<` `>` và phím mũi tên, không chỉ vuốt (accessibility-checklist C1w); số trang đọc qua `aria-live="polite"`.
- Nút xóa dòng có `aria-label` "Remove <dish>"; `[-]` "Decrease <dish>"; `[+]` "Increase <dish>".
- Dòng giỏ hay dòng History vừa đổi bởi máy khác sáng nền `accent` 2 giây và đọc qua `aria-live="polite"`.
- Hộp thoại (Send, xóa dòng, Cancel, Request cancel) có tiêu đề, tiêu điểm vào hộp khi mở và trả về nút gọi khi đóng; Esc đóng.
- C7: QR có `role="img"` và `aria-label`; đếm ngược chỉ đọc ở mốc 5 phút, 1 phút và lúc hết hạn qua vùng live riêng (accessibility-checklist C7, M2).
- C6: tiêu điểm vào h1 khi hiện.
- Dưới 768 px một cột; từ 768 px hai cột; xoay màn đổi bố cục mà không mất giỏ, ô tìm hay trang đang xem.

## Ngoài phạm vi của U4

K1 (nút Approve và Reject, hiển thị "Cancel requested" kèm ghi chú) và W1 (nút gửi và rút yêu cầu của nhân viên, nút tạo QR) thuộc U5; U4 chỉ làm huy hiệu trên M1 (mục "M1 delta"). Gợi ý "Suggested for you" và "Often ordered together" thuộc U7; trợ lý AI thuộc U8; nhãn giảm giá, kcal, Best Pick, Sold out trên thẻ món thuộc U3 và U4 chỉ dùng lại `DishCard`.
