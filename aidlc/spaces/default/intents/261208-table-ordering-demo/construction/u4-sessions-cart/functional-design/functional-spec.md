# Functional Spec — U4 `u4-sessions-cart`

Đặc tả hành vi của U4: các luồng theo từng bước, các máy trạng thái, các tình huống tranh chấp, và phần U5 nhận từ U4. Dữ liệu ở `entities.md`, quy tắc ở `rules.md` (BR19–BR22), màn hình ở `frontend-components.md`. U4 **hoàn thiện** những gì U1 đã dựng cho phiên, giỏ, QR và hủy món New (xem `construction/u1-walking-skeleton/functional-design/functional-spec.md`, UC3–UC8); tài liệu này không thiết kế lại phần đó.

Stories mà U4 giao hoặc giao một phần (theo `unit-of-work-story-map.md`):

- **US2.3** Mời thêm người vào phiên (U4 chính).
- **US2.2** phần tranh chấp mã, nhận lại thiết bị, trình xem trước liên kết (AC2.2.4–AC2.2.6).
- **US3.1** phần C1w màn rộng và tìm món (AC3.1.4, AC3.1.5).
- **US3.2** Giỏ chung (U4 chính; AC3.2.1 là Skeleton của U1).
- **US3.3** phần từ chối giỏ đã đổi và món vừa Sold out hoặc ẩn (AC3.3.4, AC3.3.5).
- **US3.4** Theo dõi và hủy món (U4 chính; AC3.4.1 và AC3.4.3 là Skeleton của U1): yêu cầu hủy món Cooking hoặc Ready, nhãn "Cancel requested" (AC3.4.4–AC3.4.6).

Các story của Unit khác mà U4 chỉ cung cấp một phần dữ liệu hay hành vi: US4.1 (AC4.1.7, AC4.1.8, nút Approve và Reject của bếp, U5) và US5.2 (AC5.2.3, Waiter gửi yêu cầu hủy từ W1, U5). Hai phần này nằm ở mục "U5 nhận gì từ U4". Riêng huy hiệu "Cancel requested" trên M1 (AC3.4.4) không Unit nào được giao, nên U4 làm (BR22.8).

## Hiện trạng U1 và phần U4 thêm hoặc đổi

| Chủ đề | U1 đã có (mã nguồn) | U4 thêm hoặc đổi |
|---|---|---|
| Tạo QR mời | `createJoinCode` cho thiết bị và nhân viên; route đã có; `x-roles` cho khách | C7 trong giao diện khách; kiểm chứng quy tắc BR19.1, BR19.2, BR19.7 |
| Dùng mã | `join` dùng có điều kiện, nhận lại thiết bị cùng phiên, `GET` không dùng mã | Chốt tình huống tranh chấp và nhận lại thành quy tắc có kiểm thử (BR19.3, BR19.4, BR19.5); C6 phân biệt ba lý do và trang "Start ordering" chuyển sang C6 (BR22.6) |
| Tên phiên | `letterFor`, `smallestFreeLetter` đúng sau Z | Chỉ thêm kiểm thử biên (BR19.6) |
| Giỏ | `addLine` gộp dòng cùng món và cùng ghi chú; `updateLine` luôn tăng version; `removeLine` có ở lõi nhưng chưa có route; `submit` không so version; `getCart` không trả người thêm | Bỏ gộp dòng (BR20.8); sửa không đổi giá trị không tăng version (BR20.1); thêm route DELETE (BR20.4); so `cartVersion` và `DISH_UNAVAILABLE` khi gửi (BR20.2, BR20.3, BR20.10); trả `addedBy` và `deviceLabel` (BR20.7) |
| Hủy món | `cancelItem` cho món New; `requestCancel`, `decideCancel` chỉ có chữ ký, ném `NotImplementedError`; bảng `CancelRequest` | Viết thân `requestCancel` (BR21.1–BR21.7), thêm `withdrawCancel` (BR21.8), giữ bất biến cờ (BR21.9), đếm thật `pendingCancelRequests` (BR21.10) |
| Màn của khách | C1 một cột, C2, C3 sơ khai (không có hộp xác nhận, không có xóa), C4 chỉ có nút Cancel, C6 một thông điệp | C1w, tìm món, C3 đầy đủ, C4 đầy đủ, C7, C6 ba lý do (BR22.1–BR22.7) |

## Luồng 1 — Khách mời thêm người vào phiên (C7, US2.3)

1. Khách đã vào phiên mở menu "..." ở header, chọn "Invite someone". Màn C7 mở và gọi `POST /sessions/{sessionId}/join-codes` với `Idempotency-Key` mới (BR22.5).
2. Máy chủ chạy BR19.1 trong giao dịch ghi: thiết bị thuộc đúng phiên, phiên đang mở; tạo JoinCode mới (≥ 128 bit, hạn 15 phút, `createdByKind = device`) và trả `{ joinUrl, expiresAt }`. Không đụng tới mã hay thiết bị nào khác (BR19.2).
3. C7 vẽ QR ở máy khách từ `joinUrl` và đếm ngược từ `expiresAt` (BR22.5).
4. Bạn cùng bàn quét QR và đi theo Luồng 2. Họ vào đúng phiên (AC2.3.1).
5. Bấm "New code" thì lặp bước 1–3; mã trước vẫn dùng được tới khi hết 15 phút.
6. Phiên đã checkout giữa chừng: bước 1 hoặc 2 trả `SESSION_CLOSED`, C7 báo "This session is closed" và chuyển C6 (AC2.3.3).

Nhân viên (Waiter, Manager, SuperAdmin) tạo mã bằng cùng route từ M2 và W1; hành vi giống hệt và đã chạy từ U1 (UC3). Nút "tạo QR" ở W1 thuộc U5, nút "New QR" ở M2 thuộc U1; U4 không thêm màn nhân viên.

## Luồng 2 — Khách vào phiên bằng mã (tranh chấp, nhận lại, xem trước liên kết)

1. Khách mở `/join/{code}`. Trình duyệt gọi `GET /join/{code}` chỉ đọc (BR19.5). Trình xem trước liên kết của ứng dụng nhắn tin, nếu có, chỉ gọi tới đây và không làm mất mã.
2. Máy chủ trả `codeState`, `label`, `alreadyInSession`, `currentSessionLabel`. Trang chọn một trong ba nhánh:
   - `alreadyInSession = true`: nút "Continue ordering" (nhận lại thiết bị, BR19.4); bấm thì `POST /join/{code}` trả `{ sessionId, label }` mà không đụng tới mã, rồi vào C1 (AC2.2.6);
   - `codeState` khác `valid` và chưa là thành viên: chuyển C6 với lý do "invalid", hoặc "closed" nếu `codeState = invalidated` (phiên đã đóng, BR22.6);
   - còn lại: nút "Start ordering", hoặc câu hỏi chuyển phiên khi `currentSessionLabel` có giá trị (BR3.7 của U1).
3. Khách bấm nút. Trình duyệt gửi `POST /join/{code}` kèm `Idempotency-Key` (và `leaveCurrent` nếu đổi phiên). Trang không tự gửi (BR19.5).
4. Máy chủ chạy trong một giao dịch ghi, theo thứ tự:
   - phiên đóng thì `SESSION_CLOSED`;
   - thiết bị đã là thành viên của phiên này thì trả kết quả, mã không đổi (BR19.4);
   - mã bị vô hiệu thì `JOIN_CODE_EXPIRED`; mã đã dùng thì `JOIN_CODE_USED`; mã quá 15 phút thì `JOIN_CODE_EXPIRED`;
   - thiết bị đang ở phiên mở khác mà không có `leaveCurrent` thì `SESSION_SWITCH_REQUIRED`;
   - còn lại: đặt `usedAt` có điều kiện, tạo GuestDevice, đặt cookie.
5. **Tranh chấp.** Hai thiết bị bấm cùng lúc: hai POST xếp hàng. Thiết bị đến trước thắng; thiết bị sau nhận `JOIN_CODE_USED`, không có GuestDevice, không có cookie, và chuyển C6 với lý do "used" ("This QR code has already been used...", BR19.3, AC2.2.5).
6. Thành công: C1. Tải lại trang hoặc khóa rồi mở lại điện thoại vẫn trong phiên nhờ cookie (BR3.5, AC2.2.3 của U1).

## Luồng 3 — Thêm, sửa, xóa dòng giỏ (US3.2)

1. **Thêm** từ C1, C2 hoặc từ gợi ý: `POST /sessions/{sessionId}/cart/lines` với `dishId`, `quantity` 1–20, `note` ≤ 200. Máy chủ kiểm phiên mở, kiểm món còn bán (BR20.10), tạo **một dòng mới** kể cả khi cùng món và cùng ghi chú với dòng có sẵn (BR20.8), ghi `addedBy`, tăng version (BR20.1) và phát `cart.changed` (không giới hạn số dòng, BR20.9).
2. **Sửa**: `PATCH .../cart/lines/{cartLineId}` mang giá trị tuyệt đối. Máy chủ đọc dòng trong giao dịch ghi, đổi chỉ các trường có trong yêu cầu, tăng version nếu có đổi (BR20.6). Hai máy sửa cùng dòng: giá trị tới sau cùng thắng; cả hai máy hội tụ nhờ `cart.changed` có version (AC3.2.3).
3. **Xóa**: nút xóa, hoặc "-" ở số lượng 1 sau khi xác nhận, gọi `DELETE .../cart/lines/{cartLineId}`. Dòng bị gỡ, version tăng, `cart.changed` phát (BR20.4).
4. **Tranh chấp sửa và xóa.** Dòng đã bị gỡ trước khi PATCH hay DELETE tới: `CART_LINE_REMOVED` với `details.cart`; client hiện "This item was removed by another device" ở dòng rồi hiển thị giỏ mới (BR20.5). Tương tự khi đơn vừa gửi làm trống giỏ.
5. **Ghi thiết bị.** Mỗi dòng trong giỏ trả `addedBy = { kind, label }`; C3 hiện "Added by Guest 2" hoặc "You" (BR20.7, AC3.2.2).
6. **Cô lập phiên.** Giỏ của 1-B không thay đổi khi 1-A thêm món; sự kiện chỉ tới kênh của 1-A (BR20.11, AC3.2.4).

## Luồng 4 — Gửi đơn có so phiên bản (US3.3)

1. C3 hiện giỏ. Khách bấm Send. Hộp xác nhận "Send N items to the kitchen?" mở và **ghi lại** `cartVersion` hiện thời (BR22.3).
2. Khách bấm Send trong hộp. Trình duyệt gửi `POST /sessions/{sessionId}/orders` với `{ cartVersion }` (đúng giá trị đã ghi ở bước 1) và `Idempotency-Key` mới.
3. Máy chủ, trong một giao dịch ghi, theo thứ tự (BR20.3): tra khóa idempotency → phiên mở → so `cartVersion` → giỏ không rỗng → mọi món còn bán.
4. **Giỏ đã đổi** (một máy khác thêm, sửa, xóa hoặc đã gửi): `CART_CHANGED` với `details.cart`; không tạo đơn, giỏ nguyên. Client thay giỏ, hiện "Cart changed, please review" ngay trên nút Send; khách xem lại và gửi lần nữa với khóa mới (AC3.3.5).
5. **Món vừa Sold out hoặc bị ẩn**: `DISH_UNAVAILABLE` với mọi `dishIds` không bán được; không tạo đơn, giỏ nguyên; C3 tô các dòng đó và tắt Send tới khi chúng được xóa (BR20.10, BR22.3, AC3.3.4).
6. **Phiên đã checkout**: `SESSION_CLOSED`; chuyển C6 (AC3.3.6 của U1).
7. **Hợp lệ**: U1 tạo đúng một đơn, làm trống giỏ, version tăng, phát `order.placed` và `cart.changed`; client hiện "Order sent" (AC3.3.1, AC3.3.2).
8. **Hai máy cùng bấm Send:** cùng `cartVersion`, hai POST xếp hàng; máy đến trước tạo đơn, máy sau nhận `CART_CHANGED` kèm giỏ trống. Đúng một đơn (BR20.2).
9. **Gửi lại vì mạng chập chờn:** cùng khóa, cùng nội dung thì trả đơn cũ (BR9.1); client chỉ giữ khóa cũ khi không có phản hồi nào, và sinh khóa mới sau mọi phản hồi có mã lỗi (BR20.3).

## Luồng 5 — Tìm món và C1w (US3.1)

1. C1 tải `GET /menu` một lần (U1, U3) và giữ danh sách trong bộ nhớ; `dish.availability_changed` cập nhật danh sách (U3).
2. Khách gõ vào ô tìm. Sau 150 ms, client chuẩn hóa truy vấn và tên món (bỏ dấu, chữ thường) rồi lọc theo chuỗi con trên **mọi nhóm** (BR22.1). Không có lời gọi máy chủ. Kết quả gồm món bán và món Sold out; món Hidden vốn không có trong danh sách (AC3.1.4).
3. Không có kết quả thì hiện "No dishes found". Xóa ô tìm thì quay về nhóm đang chọn.
4. Từ 768 px, C1 thành C1w: cột trái là carousel món phân trang (2×2 hoặc 2×3 thẻ), cột phải là giỏ và History (BR22.2, AC3.1.5). Chuyển trang bằng nút `<` `>`, vuốt, hoặc phím mũi tên khi tiêu điểm nằm trong carousel.
5. Giỏ và History ở cột phải là C3 và C4 nhúng, nên mọi quy tắc của Luồng 3, 4, 6 áp dụng nguyên vẹn.

## Luồng 6 — Khách gửi yêu cầu hủy món Cooking hoặc Ready (US3.4, ADR-003)

1. C4 hiện mỗi món theo trạng thái (BR22.4). Món Cooking hoặc Ready chưa có yêu cầu chờ có nút "Request cancel", không có nút hủy thẳng (AC3.4.4).
2. Khách bấm. Hộp xác nhận hiện tên món, ô ghi chú tùy chọn (≤ 200 ký tự) và hai nút "Send request", "Keep item".
3. Khách xác nhận. Trình duyệt gửi `POST /items/{orderItemId}/cancel-requests` với `{ expectedStatus, version, note? }` (trạng thái và version mà C4 đang hiện) và `Idempotency-Key` mới.
4. Máy chủ, trong một giao dịch ghi, theo thứ tự (BR21.1–BR21.6): món tồn tại → quyền (khách đúng phiên; Kitchen bị chặn) → phiên mở → `expectedStatus` ∈ {Cooking, Ready} → khớp trạng thái và version → chưa có yêu cầu chờ → kiểm `note`.
5. Hợp lệ: thêm CancelRequest, bật `cancelRequested`; status và version không đổi (BR21.5); sau commit phát `cancel.requested` lên kitchen, staff và session. K1 hiện "Cancel requested" kèm ghi chú và nút Approve, Reject (U5); W1 và M1 hiện cờ; C4 hiện nhãn "Cancel requested" trong ≤ 2 giây (AC3.4.4).
6. Trong lúc chờ, bếp vẫn chuyển món (Cooking sang Ready); yêu cầu vẫn còn (ADR-003). Món sang Served thì `transition` đóng yêu cầu "expired" trong cùng giao dịch (hàm trợ giúp của U4, BR21.9).
7. Lỗi được trả tại chỗ trên dòng món:
   - món đã chuyển trước (Cooking sang Ready, Served, Cancelled): `STATUS_CONFLICT`, thông điệp theo FR5.6 và món hiện tại ở `details.item`; nếu món vẫn hủy được (đã sang Ready) thì nút "Request cancel" hiện lại với trạng thái mới (BR21.2, AC3.4.5);
   - đã có yêu cầu chờ (của chính khách bấm hai lần ở hai máy, hay của Waiter): `CANCEL_ALREADY_REQUESTED` (BR21.3);
   - phiên đã đóng: `SESSION_CLOSED`, chuyển C6 (BR21.6).
8. Bếp quyết định (U5, Luồng 8): C4 hiện "Cancel rejected by kitchen" khi bị từ chối (AC3.4.6); khi duyệt, món thành Cancelled và không tính tiền.

Nhân viên gửi cùng yêu cầu bằng lời gọi `requestCancel` trong tiến trình (U5, từ W1 hoặc M1) hoặc bằng cùng route; không có nhánh riêng cho nhân viên.

## Luồng 7 — Rút lại yêu cầu hủy (Q3)

1. Yêu cầu đang chờ, C4 hiện nhãn "Cancel requested" kèm nút "Withdraw cancel request" cho thiết bị đã gửi. Nhân viên rút từ W1 hoặc M1 (U5 vẽ) bằng cùng route.
2. Người rút bấm và xác nhận. Trình duyệt gửi `POST /cancel-requests/{cancelRequestId}/withdraw` với `Idempotency-Key` mới (BR21.8).
3. Máy chủ: yêu cầu tồn tại → người rút là người gửi hoặc nhân viên → yêu cầu còn chờ. Trong một giao dịch ghi: `decision = withdrawn`, `decidedBy`, `decidedAt`, `cancelRequested = false`; status và version món không đổi.
4. Sau commit phát `cancel.decided` với `decision = withdrawn` lên kitchen, staff, session. K1 bỏ nút Approve và Reject; C4 bỏ nhãn "Cancel requested" và hiện "Cancel request withdrawn" (BR21.9).
5. **Tranh chấp với bếp.** Approve hoặc Reject tới trước: người rút nhận `CANCEL_REQUEST_CLOSED` kèm `decision` và món hiện tại. Rút tới trước: Approve, Reject của bếp nhận cùng lỗi, K1 vẽ lại và mất nút.
6. Rút lại hai lần nhận `CANCEL_REQUEST_CLOSED`; thiết bị cùng phiên không phải người gửi cố rút nhận `FORBIDDEN`; thiết bị phiên khác nhận `NOT_FOUND`. Không trường hợp nào đổi dữ liệu.

## Luồng 8 — Bếp quyết định (thuộc U5, ghi ở đây để U4 giữ đúng giao diện)

U5 viết `decideCancel` và nút Approve, Reject ở K1 (AC4.1.7, AC4.1.8). Phần U4 cần từ U5 và phần U4 đã chuẩn bị nằm ở mục "U5 nhận gì từ U4".

## Máy trạng thái

### CancelRequest

```mermaid
stateDiagram-v2
    [*] --> Pending: requestCancel
    Pending --> Approved: U5 decideCancel Approve
    Pending --> Rejected: U5 decideCancel Reject
    Pending --> Withdrawn: U4 withdrawCancel
    Pending --> Expired: U5 mon sang Served
    Pending --> Superseded: Checkout huy ngay
    Approved --> [*]
    Rejected --> [*]
    Withdrawn --> [*]
    Expired --> [*]
    Superseded --> [*]
```

- Chỉ trạng thái `Pending` (decision rỗng) làm `ItemProgress.cancelRequested = true` (BR21.9).
- Mọi trạng thái khác là cuối; không có đường quay lại `Pending`. Món còn Cooking hoặc Ready sau Rejected hoặc Withdrawn nhận được một CancelRequest **mới** (BR21.4).
- Món Cooking sang Ready, hay Remake, không đổi `Pending` (ADR-003).

### Cờ "Cancel requested" của món (quan hệ với trạng thái món)

| Trạng thái món | Gửi yêu cầu | Cờ có thể bật |
|---|---|---|
| New | không (hủy thẳng bằng `cancelItem`) | không |
| Cooking | có | có |
| Ready | có | có |
| Served | không (`STATUS_CONFLICT` "This item is already Served") | không; yêu cầu đang chờ đóng "expired" (U5) |
| Cancelled | không (`STATUS_CONFLICT` "This item was cancelled") | không |

### Cart và version

```mermaid
stateDiagram-v2
    [*] --> V0: mo phien
    V0 --> Vn: them, sua doi gia tri, xoa dong
    Vn --> Vn: moi thay doi tang version them 1
    Vn --> Vk: gui don thanh cong lam trong gio va tang version
    Vk --> Vn: thay doi tiep theo
```

`version` chỉ tăng. Gửi đơn thành công cũng tăng (giỏ trống ở version mới); một thiết bị còn giữ version cũ nhận `CART_CHANGED`.

### Mã QR (JoinCode), phần U4 thêm

Trạng thái và chuyển trạng thái của JoinCode giữ nguyên U1. U4 bổ sung hai điều: (a) `GET` và `HEAD` không bao giờ làm đổi trạng thái (BR19.5); (b) thiết bị đã là thành viên đi vào phiên mà không tiêu thụ mã, nên mã đã `used` hay `expired` không thành lỗi với họ (BR19.4).

## Tình huống tranh chấp và biên đã xét

| Tình huống | Kết quả | Quy tắc |
|---|---|---|
| Hai thiết bị cùng bấm "Start ordering" với một mã | Đúng một thiết bị vào; thiết bị kia C6 "has already been used" | BR19.3 |
| Thiết bị đã trong phiên mở lại QR cũ (đã dùng hoặc hết hạn) | Vào lại phiên, không C6 | BR19.4 |
| Ứng dụng nhắn tin mở đường dẫn QR để xem trước | Mã còn nguyên | BR19.5 |
| Nhân viên hoặc khách tạo mã mới khi đã có mã chưa dùng | Cả hai mã cùng dùng được, mỗi mã một lần, không ai bị đẩy ra | BR19.2 |
| Tạo mã mời khi phiên vừa checkout | `SESSION_CLOSED`, C6 | BR19.1 |
| Phiên thứ 27 trên một bàn | Tên 1-AA (kế tiếp 1-AB, và sau 1-ZZ là 1-AAA) | BR19.6 |
| Hai máy sửa cùng dòng | Giá trị tới sau cùng thắng, cả hai hội tụ | BR20.6 |
| Một máy sửa, máy kia xóa cùng dòng | Bên tới trước thắng; bên sau `CART_LINE_REMOVED` | BR20.5 |
| Hai máy xóa cùng một dòng | Máy sau nhận `CART_LINE_REMOVED` (thông tin, không sự cố) | BR20.5 |
| Máy A mở hộp Send, máy B sửa giỏ, A bấm Send | `CART_CHANGED` kèm giỏ mới; không đơn | BR20.2, BR22.3 |
| Hai máy cùng bấm Send | Một đơn; máy sau `CART_CHANGED` (giỏ trống) | BR20.2 |
| Gửi lại sau `CART_CHANGED` với cùng khóa | Vẫn 409 cũ; vì thế client dùng khóa mới | BR20.3 |
| Món trong giỏ vừa Sold out hoặc ẩn rồi Send | `DISH_UNAVAILABLE` kèm tất cả món; giỏ nguyên | BR20.10 |
| Cùng món thêm hai lần | Hai dòng riêng, mỗi dòng giữ thiết bị | BR20.8 |
| Khách Request cancel đúng lúc bếp chuyển Cooking sang Ready | `STATUS_CONFLICT` "This item is already Ready"; gửi lại được | BR21.2 |
| Khách Request cancel đúng lúc món sang Served | `STATUS_CONFLICT` "This item is already Served"; không có nút nữa | BR21.2 |
| Khách hủy món New đúng lúc bếp chuyển Cooking | Bên tới trước thắng; khách thấy "This item is already Cooking", rồi có nút Request cancel | BR6.2 (U1), BR21.2 |
| Khách và Waiter cùng gửi yêu cầu cho một món | Người đến sau `CANCEL_ALREADY_REQUESTED` | BR21.3 |
| Bấm "Send request" hai lần, hoặc mạng chập chờn | Cùng khóa trả cùng `cancelRequestId`; một yêu cầu | BR21.4 |
| Khách gửi yêu cầu cho món phiên khác | `NOT_FOUND` (che sự tồn tại, như món không có) | BR21.1 |
| Approve với version cũ khi món vẫn Cooking hoặc Ready (U5) | U5 quyết; khuyến nghị chấp nhận, version chỉ để phát hiện Served hoặc Cancelled | BR21.9 |
| Rút lại đúng lúc món sang Served | Bên tới trước thắng: Served trước thì yêu cầu đã "expired", rút nhận `CANCEL_REQUEST_CLOSED` (decision expired); rút trước thì Served bình thường | BR21.8, BR21.9 |
| Gửi yêu cầu đúng lúc Remake (Ready sang Cooking, U5) | Remake tăng version nên yêu cầu với version cũ nhận `STATUS_CONFLICT` và gửi lại được; yêu cầu đang chờ không bị Remake đóng | BR21.2 |
| Hai thiết bị gửi lại POST /join cùng Idempotency-Key | Thiết bị thứ hai không nhận token; token của người thắng không bị xoay | BR19.8 |
| Khách rút yêu cầu sau checkout | `SESSION_CLOSED` (lớp API); nhân viên: `CANCEL_REQUEST_CLOSED` (superseded) | BR21.6 |
| Khách hay nhân viên gửi sau checkout | `SESSION_CLOSED` | BR21.6 |
| Rút lại đúng lúc bếp Approve hoặc Reject | Bên tới trước thắng; bên sau `CANCEL_REQUEST_CLOSED` | BR21.8 |
| Thiết bị khác cùng phiên (không phải người gửi) cố rút | `FORBIDDEN`; chỉ thấy nhãn | BR21.8 |
| Bếp Reject, khách tải lại trang | Vẫn thấy "Cancel rejected by kitchen" nhờ `lastCancelDecision` | BR21.9 |
| Gõ "pho" ở ô tìm | Khớp "Phở Bò" và "Pho Ga"; có cả món Sold out; không có món Hidden | BR22.1 |

## Sơ đồ thực thể (suy từ `entities.md`)

```mermaid
erDiagram
    TableSession ||--|| Cart : has
    Cart ||--o{ CartLine : contains
    TableSession ||--o{ GuestDevice : admits
    TableSession ||--o{ JoinCode : issues
    OrderItem ||--o{ CancelRequest : receives
    OrderItem ||--|| ItemProgress : tracks
```

Sơ đồ chỉ để dễ đọc; `entities.md` là nguồn chính. `AddedByView` và `PendingCancelInfo` là dạng đọc dẫn xuất, không có bảng.

## Bảng quy tắc theo luồng

| Luồng | Quy tắc |
|---|---|
| 1 Mời qua C7 | BR19.1, BR19.2, BR19.7, BR22.5 |
| 2 Vào phiên bằng mã | BR19.3, BR19.4, BR19.5, BR22.6 |
| 3 Thêm, sửa, xóa dòng | BR20.1, BR20.4, BR20.5, BR20.6, BR20.7, BR20.8, BR20.9, BR20.11 |
| 4 Gửi đơn | BR20.2, BR20.3, BR20.10, BR22.3 |
| 5 Tìm món và C1w | BR22.1, BR22.2 |
| 6 Yêu cầu hủy | BR21.1–BR21.7, BR21.9, BR21.10, BR22.4, BR22.7, BR22.8 |
| 7 Rút lại | BR21.8, BR21.9, BR22.4 |
| Tên phiên | BR19.6 |

## U5 nhận gì từ U4

U5 viết `decideCancel`, nút Approve, Reject ở K1, W1 (gồm nút gửi yêu cầu của Waiter), M1 và đóng yêu cầu khi món Served hoặc khi checkout. U4 bàn giao:

1. **`requestCancel` đã chạy** (BR21.1–BR21.7): U5 gọi lại hàm này trong tiến trình cho Waiter và Manager, không viết lại. Chữ ký có thêm trường tùy chọn `note` ở tham số thứ tư.
2. **`withdrawCancel`** (BR21.8): hàm và route mới do U4 viết; U5 gọi từ W1 và M1 cho nhân viên rút yêu cầu.
3. **Bất biến cờ** (BR21.9): U4 viết hàm trợ giúp `closeCancelRequest(tx, requestId, decision, actor)` (tắt cờ, đặt `decision` bằng cập nhật có điều kiện `decision IS NULL`, tăng `cancelRevision`, phát `cancel.decided`). U5 dùng lại cho `decideCancel` và `applyCheckoutDecisions` ("superseded"), không tự viết. Việc đóng "expired" khi món sang Served do **U4** thêm vào `transition` của U1 (một chỗ gọi hàm trợ giúp), để bất biến đúng ngay từ U4; U5 chỉ giữ cho các đường mới (lùi trạng thái, Remake).
4. **Đóng một yêu cầu đã đóng**: nếu `decideCancel` gặp yêu cầu đã có `decision` (kể cả `withdrawn`), trả `CANCEL_REQUEST_CLOSED` với `details = { decision, item }`; K1 vẽ lại món và bỏ nút. Đây là mã lỗi cùng loại với BR21.8.
5. **Cờ không tăng version nhưng tăng `cancelRevision`** (BR21.5). Reject, "expired" và "superseded" không tăng version; chỉ Approve (món thành Cancelled) tăng version vì đổi trạng thái. Approve và Reject mang version (ADR-003): khuyến nghị cho U5 là chấp nhận khi trạng thái hiện tại vẫn là Cooking hoặc Ready dù version khác (vì bếp chuyển Cooking sang Ready giữa lúc xem và bấm không làm yêu cầu mất hiệu lực), và dùng version chỉ để phát hiện món đã sang Served hoặc Cancelled ("expired").
6. **Sự kiện:** `cancel.requested { cancelRequestId, item }` (U4 phát); `cancel.decided { cancelRequestId, decision, item }` có thêm giá trị `withdrawn` (U4 phát khi rút; U5 phát các giá trị còn lại). Cả hai mang `item` có `cancelRequested` đã cập nhật.
7. **`OrderItemView`** có ba trường tùy chọn mới: `cancelRequest` (kiểu `PendingCancelInfo`: cancelRequestId, requestedByLabel, requestedAt, note) khi cờ bật, `lastCancelDecision` (BR21.9) và `cancelRevision`. K1 và W1 đọc từ đây, không cần gọi thêm.
8. **`pendingCancelRequests`** ở kênh staff là số thật (BR21.10); W1 dùng làm huy hiệu. M1 do U4 vẽ (BR22.8), U5 không phải làm.
9. **Client ghép món** (BR22.7): một hàm `mergeItem` so cặp (version, cancelRevision) cho mọi đường (kể cả `regroup` của K1 và W1); U5 dùng chung hàm đó thay vì viết riêng.
10. **Mã lỗi mới** `CANCEL_ALREADY_REQUESTED` và `CANCEL_REQUEST_CLOSED` (xem phần hợp đồng).

## Thay đổi hợp đồng và mã dùng chung

Các điểm U4 cần thêm hoặc đổi, để Code Generation sửa `packages/contracts` và các file dùng chung và ghi vào `memory.md` của stage Code Generation. Mọi thay đổi là **thêm trường tùy chọn, thêm route, thêm mã lỗi hoặc thêm giá trị enum**; không đổi tên hay đổi nghĩa cái đã có.

- **Route mới** `DELETE /sessions/{sessionId}/cart/lines/{cartLineId}` đã có trong `contract-summary.md` (x-owner U4); chỉ cần cài đặt, 200 trả Cart, 409 `CART_LINE_REMOVED`.
- **Route mới** `POST /cancel-requests/{cancelRequestId}/withdraw` (x-owner U4, `x-roles`: SA, M, W, G). Có `Idempotency-Key`. 200 `{ decision: "withdrawn", item }`; lỗi 403, 404, 409 `CANCEL_REQUEST_CLOSED`, 409 `SESSION_CLOSED` không áp dụng (BR21.6).
- **`POST /items/{orderItemId}/cancel-requests`**: thân là `ItemCommand` cộng `note` tùy chọn (≤ 200). Chữ ký `requestCancel` ở C12 thêm `note?` (cùng thân). Thêm phản hồi 400, 403, 404, 409 `CANCEL_ALREADY_REQUESTED`.
- **Mã lỗi mới** (thêm vào `ErrorCode`, `ERROR_STATUS`, `ERROR_MESSAGE`): `CANCEL_ALREADY_REQUESTED` 409 "A cancel request is already pending for this item"; `CANCEL_REQUEST_CLOSED` 409 "This cancel request is already closed".
- **`CancelRequest.decision`** và `cancel.decided.decision` thêm giá trị `withdrawn`; `cancelRequest` (kiểu mới `PendingCancelInfo`, KHÔNG dùng lại tên `CancelRequestView` của `packages/contracts/src/actor.ts` vì kiểu đó mang `requestedById` thô), `lastCancelDecision` và `cancelRevision` thêm vào `OrderItemViewSchema`; `cancel.requested` giữ `{ cancelRequestId, item }`.
- **`Cart.lines[].addedBy`** `{ kind, label }` (đã có trong hợp đồng, x-owner U4): `getCart` điền; label staff là tên vai trò chung, không phải `displayName`. **`deviceLabel`** là trường tùy chọn mới của kết quả `POST /join` và của `GET /join/{code}` khi `alreadyInSession`; web lưu trong join-store. Không đưa vào ảnh chụp kênh: `RealtimeHub.snapshot(channels)` và `views.channelState(db, channel)` không nhận `actor`, nên đưa vào đó phải đổi cả hai chữ ký.
- **`POST /join` replay (BR19.8):** `onReplay` ở `apps/server/src/api/routes.ts` đổi: cookie khớp thiết bị đã lưu thì trả kết quả đã lưu, không gọi `reissueDeviceToken`; không khớp thì chỉ cấp lại token khi thiết bị chưa gọi API nào, vào chưa quá 60 giây và không mang cookie phiên khác, còn lại `JOIN_CODE_USED`. Cần test: hai thiết bị cùng khóa (thiết bị 2 không nhận token, token của thiết bị 1 vẫn dùng được), replay hợp lệ mất phản hồi, replay quá 60 giây.
- **`GET /tables`** thêm `pendingCancelRequests` tùy chọn cho mỗi phiên mở (BR22.8, BR21.10).
- **`getSellable` (MenuCatalog, U3)** dựng thông điệp "<A>, <B> are no longer available" cho nhiều món (BR20.10); hiện chỉ có thông điệp riêng khi một món.
- **`transition` (KitchenWorkflow, U1)** đóng yêu cầu chờ "expired" khi `to = Served` (BR21.9); `closeCancelRequest` là hàm dùng chung.
- **`GET /menu`** giữ nguyên, **không thêm** tham số `q` (tìm ở máy khách, Q1).
- **Lược đồ cơ sở dữ liệu:** `cancel_request.note` và enum `decision` (xem "Migration của U4" ở `entities.md`).
- **Lõi:** `SharedCart.addLine` bỏ gộp dòng; `updateLine` không tăng version khi không đổi giá trị; `submit` nhận `cartVersion` và kiểm theo BR20.2, BR20.3, BR20.10; `getCart` trả `addedBy`; `KitchenWorkflow.requestCancel` viết thân và `withdrawCancel` thêm mới; `core/src/index.ts` tính `pendingCancelRequests` thật.
- **Web:** `mergeItem` trong `merge.ts` so cặp (version, cancelRevision) và mọi đường ghép dùng nó (BR22.7: `reduceSession`, `regroup`, `details.item` của lỗi, nạp History); `m1` thêm huy hiệu (BR22.8); `c6` nhận `reason`; trang `join.$code` chuyển C6 theo BR22.6.
- **Kiểm thử:** U1 đang có test cho gộp dòng và cho PATCH luôn tăng version (nếu có) phải đổi theo BR20.8 và BR20.1.

## Sửa tài liệu thượng nguồn

Thiết kế này theo quyết định của người làm (Q1–Q6) và theo mockup. Các tài liệu sau cần sửa trước Build and Test; U4 không tự sửa:

- `requirements.md` FR7.5 và bảng phân quyền: thêm "Rút lại yêu cầu hủy" (Super admin ✓, Quản lý ✓, Phục vụ ✓, Bếp –, Khách ✓ chỉ yêu cầu do chính thiết bị mình gửi); FR7.5 ghi yêu cầu có ghi chú tùy chọn tối đa 200 ký tự và thêm quyết định "withdrawn" vào danh sách quyết định đóng yêu cầu (Q2, Q3).
- `requirements.md` FR3.7: "Hệ thống không chuyển thiết bị từ phiên này sang phiên khác" mâu thuẫn với BR3.7 của U1 (chuyển phiên khi khách xác nhận); sửa thành "chuyển phiên chỉ khi khách xác nhận" (xem Điểm cần xác nhận, nhóm (i), điểm 5).
- `requirements.md` FR4.1: ghi rõ ô tìm theo tên không phân biệt hoa thường và dấu tiếng Việt, lọc ở máy khách (Q1).
- `stories.md` AC3.1.4: thêm "không phân biệt dấu" ("pho" khớp "Phở"); AC3.4.4: nhắc ghi chú tùy chọn; thêm AC cho "Withdraw" (người gửi và nhân viên rút, cờ tắt, bếp thấy ngay) vào US3.4 (hoặc US5.2 cho nhân viên); AC cho yêu cầu thứ hai bị từ chối ("A cancel request is already pending for this item").
- `contract-summary.md`:
  - mô tả `GET /menu` ("U4 thêm tham số q"): bỏ ý thêm `q`;
  - thêm path `POST /cancel-requests/{cancelRequestId}/withdraw` và dòng `x-roles` tương ứng `[SA, M, W, G]`;
  - `POST /items/{orderItemId}/cancel-requests`: thân có `note`, thêm phản hồi 400, 403, 404, 409 `CANCEL_ALREADY_REQUESTED`;
  - bảng mã lỗi: thêm `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED`;
  - `cancel.decided`: thêm `withdrawn` vào `decision`; `OrderItemView`: thêm `cancelRequest` (kiểu `PendingCancelInfo`), `lastCancelDecision`, `cancelRevision`; `POST /join` và `GET /join`: thêm `deviceLabel`; `GET /tables`: thêm `pendingCancelRequests`;
  - C12: `requestCancel` thêm `note?`, thêm `withdrawCancel: "(tx?, actor, cancelRequestId) -> { decision: withdrawn, item }; thân U4"`; ghi chú "Chữ ký của C12 thuộc U1" cần thêm ngoại lệ cho hai thay đổi này.
- `unit-of-work.md` U4: ghi thêm "rút lại yêu cầu hủy" vào KitchenWorkflow; ghi rằng tên phiên sau Z đã đúng từ U1 và U4 chỉ kiểm thử.
- `refined-mockups` (C3, C4, C7, M1): C4 thêm ô ghi chú trong hộp "Request cancel" và nút "Withdraw cancel request"; C3 bỏ dòng "Shared with N devices" (Điểm cần xác nhận, nhóm (ii), điểm 5); M1 thêm huy hiệu "Cancel requested (N)" trên thẻ phiên (BR22.8).
- Các mục ADR-003 trong `contract-summary.md`, mục "Open questions", dòng C12 ("`requirements.md` ... chưa sửa theo ADR-003") vẫn đang mở; việc sửa theo ADR-003 là điều kiện đã nêu ở `unit-of-work.md` (ghi chú trước Functional Design của U4) và không thuộc U4.

`traceability.json` giữ `OK` cho AC3.1.4 và AC3.4.4 vì BR22.1, BR21.x đã phủ nội dung đã sửa (không phân biệt dấu, ghi chú); phần "Withdraw" không có AC gốc nên các quy tắc BR21.7 và BR21.8 nằm ở mảng `reverse`.

## Bàn giao cho NFR Requirements

Các lựa chọn không giới hạn (Q4 số dòng giỏ, Q6 số thiết bị, không giới hạn số mã mời, không giới hạn gửi lại yêu cầu hủy) giữ nguyên ở mức nghiệp vụ. Cần một trần KỸ THUẬT chống lạm dụng ở tầng route, không đổi quyết định trên:

- kích thước thân yêu cầu của mọi route ghi (đã có `BODY_LIMITS` ở ApiLayer; thêm giá trị cho `cart/lines`, `cancel-requests` và `withdraw`, ghi chú tối đa 200 ký tự);
- số yêu cầu ghi mỗi thiết bị hoặc mỗi tài khoản trong một phút (đề xuất một con số cao như 120, đo ở NFR Requirements), trả `RATE_LIMITED`;
- kích thước tối đa của sự kiện `cart.changed` và của History, và kiểm đo hiệu năng NFR2 với giỏ vài chục dòng;
- tần suất tạo mã mời của một thiết bị.

## Điểm cần xác nhận

Chia hai nhóm: (i) điểm cần người làm quyết định, kèm khuyến nghị; (ii) điểm thiết kế đã tự giải quyết, kèm cách giải quyết (người làm có thể đảo lại).

### (i) Cần người làm quyết định

1. **Chữ ký C12 do U1 sở hữu nhưng U4 cần thêm `note?` vào `requestCancel` và thêm hàm `withdrawCancel`.** `contract-summary.md` ghi "U4 và U5 chỉ viết thân hàm, không đổi chữ ký". Khuyến nghị: chấp nhận, vì thêm tham số tùy chọn và thêm hàm mới là thay đổi tương thích; cần U1 (chủ hợp đồng) đồng ý và `unit-of-work.md` U4 ghi thêm `withdrawCancel`.
2. **Hai mã lỗi mới `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED` và giá trị `withdrawn` của sự kiện `cancel.decided` (U5 sở hữu).** Khuyến nghị: dùng mã riêng, vì thông điệp rõ hơn và test phân biệt được; phương án ít mã hơn là `STATUS_CONFLICT` kèm thông điệp riêng (K1 vẫn vẽ lại món theo `details.item`).
3. **Q3 (rút lại yêu cầu) và ghi chú hủy (Q2) lệch với `requirements.md` FR7.5, bảng phân quyền, ADR-003 và `stories.md`** (không có "withdrawn", không có dòng phân quyền, không có AC). Danh sách sửa nằm ở "Sửa tài liệu thượng nguồn". Khuyến nghị: sửa thượng nguồn theo Q3 như đã làm với ADR-003; quyền rút là người gửi (đúng thiết bị gửi) hoặc Waiter, Manager, SuperAdmin; Kitchen không rút vì đã có Reject.
4. **Hiển thị "Cancel requested" trên M1 (AC3.4.4, AC5.2.3).** Không Unit nào khác được giao vẽ M1. Thiết kế đã giao cho U4 làm phần nhỏ (huy hiệu theo phiên, BR22.8, kèm `pendingCancelRequests` ở `GET /tables`); K1 và W1 do U5 vẽ (AC4.1.7, AC5.2.3). Khuyến nghị: giữ cách này; nếu muốn nhẹ hơn, đánh dấu M1 là Deferred có chủ U5.
5. **FR3.7 mâu thuẫn với BR3.7 của U1.** FR3.7 nói "Hệ thống không chuyển thiết bị từ phiên này sang phiên khác", còn BR3.7 (quyết định Q1 của U1) cho thiết bị đang ở phiên mở hỏi và chuyển khi quét QR phiên khác, và mã U1 đã làm vậy; U4 không đổi hành vi này. Khuyến nghị: giữ BR3.7 vì đó là quyết định đã duyệt của người làm, và sửa FR3.7 thượng nguồn thành "chuyển phiên chỉ khi khách xác nhận".

### (ii) Thiết kế đã tự giải quyết

1. **Cờ `cancelRequested` không tăng `version` của món (BR21.5).** Lý do: bếp đang bấm chuyển trạng thái bằng version mình thấy không bị `STATUS_CONFLICT` chỉ vì có người gửi hay rút yêu cầu (ADR-003, AC4.1.8). Cách giải quyết: thêm `cancelRevision` dẫn xuất (số yêu cầu đã tạo cộng số đã đóng), và MỘT hàm `mergeItem` so cặp (version, cancelRevision) cho mọi đường ghép (BR22.7: sự kiện, `regroup` của K1 và W1, `details.item` của lỗi, History), thay cho ngoại lệ "bằng version" chỉ áp cho `cancel.*`. Phương án khác (tăng version mỗi lần đổi cờ) bị bỏ vì làm bếp gặp `STATUS_CONFLICT` giả.
2. **`GET /menu?q=` trong `contract-summary.md`** ("U4 thêm tham số q") **mâu thuẫn với Q1** (lọc ở máy khách, không gọi máy chủ). Thiết kế không thêm `q`; cần xóa dòng này khỏi hợp đồng. AC3.1.4 chỉ nói "không phân biệt hoa thường"; Q1 thêm "không phân biệt dấu".
3. **C6 cho mã đã dùng.** AC2.2.2 và FR3.3 nói thiết bị thấy C6 "This QR code is not valid" khi mở mã đã dùng hay hết hạn; FR3.9 nói thiết bị thua cuộc đua thấy "This QR code has already been used". U1 (BR3.4, UC4) gộp cả hai vào C6 "not valid" và mã trang `join.$code` hiện biểu ngữ tại chỗ. Thiết kế theo bảng ba lý do của mockup C6 (BR22.6): mở mã đã dùng, hết hạn hay không có thì "not valid"; thua ở POST thì "has already been used"; và chuyển sang C6 thay cho biểu ngữ. Cần xác nhận rằng khác biệt giữa hai thông điệp là chủ ý.
4. **Hộp xác nhận "Send N items to the kitchen?" (AC3.3.1 nói "giỏ có 3 món").** Không nói N là số dòng hay tổng số lượng. Thiết kế chọn tổng số lượng, cùng số với "Cart (N)" ở thanh điều hướng U1. Cũng lưu ý U1 UC6 mô tả hộp xác nhận nhưng mã `_guest.c3.tsx` hiện chưa có, và AC3.4.3 (Skeleton của U1) yêu cầu "xác nhận" hủy món New mà C4 hiện chưa có hộp; U4 bổ sung cả hai ở "C3 đầy đủ" và "C4 đầy đủ".
5. **Mockup C3 và C1w có dòng "Shared with 2 devices" và "2 devices"; không có FR, AC hay hợp đồng nào cho số thiết bị.** Thiết kế bỏ dòng này (thêm sẽ cần dữ liệu và sự kiện khi có thiết bị vào). Nếu cần giữ thì phải thêm `deviceCount` ở ảnh chụp kênh session và một sự kiện khi thiết bị vào.
6. **AC3.4.4 đòi cờ hiện ở History, K1, W1 và M1, nhưng một hàng traceability không tách được theo màn.** Giải quyết: hàng `OK` của AC3.4.4 phủ C4 và M1 bằng BR của U4 (BR22.4, BR22.8) cùng dữ liệu cho mọi màn (BR21.5, BR21.10); phần K1 và W1 được phủ bởi AC4.1.7 (US4.1) và AC5.2.3 (US5.2) của U5, vì U5 không nằm trên hàng story map của US3.4 nên không thể đặt `N/A` sang U5 cho AC3.4.4.
7. **AC4.1.7, AC4.1.8, AC5.2.3 không nằm trong `upstream_ids` của U4** vì thuộc US4.1 và US5.2 (U5). Các AC này dựa vào `requestCancel` và `withdrawCancel` của U4, nên U5 phải xếp sau U4 (đã ghi ở `unit-of-work.md`).
8. **Gửi lại yêu cầu hủy sau Reject hoặc Withdraw không có giới hạn nghiệp vụ (BR21.4).** Chọn không giới hạn vì ADR-003 không cấm và bếp thấy `lastCancelDecision` cùng ghi chú; trần kỹ thuật chống lạm dụng nằm ở mục "Bàn giao cho NFR Requirements".
9. **Nhãn người thêm dòng và người gửi yêu cầu (BR20.7).** `contract-summary.md` chỉ ghi `addedBy: { kind, label }`. Giải quyết: thiết bị là "Guest N" (suy từ thứ tự vào phiên); nhân viên là tên vai trò chung "Waiter" hoặc "Manager", KHÔNG phải `displayName`, vì dữ liệu phát cho mọi thiết bị khách. Để hiện "You", `deviceLabel` đi theo kết quả `POST /join` và lưu ở join-store, thay vì vào ảnh chụp kênh (`RealtimeHub.snapshot` và `views.channelState` không nhận `actor`, đổi chữ ký tốn hơn nhiều); mất nhãn chỉ mất chữ "You".
10. **Idempotency của `POST /join` (BR19.8).** U1 khóa idempotency theo mã băm QR và `onReplay` luôn xoay token cho `stored.guestDeviceId`, nên thiết bị thứ hai dùng lại khóa nhận cookie của người thắng. Giải quyết: replay chỉ cấp lại token cho đúng thiết bị (cookie khớp, hoặc mất phản hồi trong 60 giây và chưa gọi API nào); còn lại `JOIN_CODE_USED`.
11. **Đóng yêu cầu "expired" khi món sang Served.** `transition` của U1 chưa làm, nên bất biến cờ vỡ giữa U4 và U5. Giải quyết: U4 viết hàm `closeCancelRequest` và gọi trong `transition`; U5 dùng lại (BR21.9).
12. **Trùng tên kiểu `CancelRequestView`** trong `packages/contracts` (mang `requestedById` thô). Giải quyết: kiểu hiển thị mới tên `PendingCancelInfo`; kiểu cũ giữ cho tiến trình.
13. **Khách hỏi món hay yêu cầu của phiên khác** nhận 404 `NOT_FOUND` (BR21.1, BR21.8), thống nhất với BR20.11; `cancelItem` của U1 vẫn trả 403 và không đổi.
14. **Thông điệp `DISH_UNAVAILABLE` cho nhiều món** cần sửa `getSellable` của U3 (BR20.10).
15. **U1 đang gộp dòng cùng món và PATCH luôn tăng version.** Hai điều này không có trong thiết kế U1 (`rules.md` BR4.3 không nói gộp); Q5 và BR20.1 đổi chúng. Nếu U1 có test hay mã khác dựa vào việc gộp, phải sửa cùng lúc (xem "Thay đổi hợp đồng và mã dùng chung").
16. **AC2.1.2 (tên 1-AA) thuộc US2.1 của U1, nhưng `unit-of-work.md` đưa "tên phiên sau Z" vào U4.** U1 đã cài đúng; U4 chỉ kiểm thử (BR19.6) và dòng này nằm ở `reverse` của `traceability.json`.
17. **Chặn phiên đóng cho yêu cầu của nhân viên (FR5.7).** FR5.7 nói món của phiên đã checkout vẫn chuyển trạng thái; ADR-003 và FR7.5 nói không hủy được. Thiết kế chặn cả khách lẫn nhân viên (BR21.6); không có mâu thuẫn, ghi lại để người làm xác nhận rằng nhân viên cũng không gửi được yêu cầu sau checkout.
