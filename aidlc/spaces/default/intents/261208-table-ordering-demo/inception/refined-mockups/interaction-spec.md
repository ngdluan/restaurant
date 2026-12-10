# Đặc tả tương tác — Demo đặt món tại bàn

Đầu vào: `mockups.md`, `stories.md`, `requirements.md` (FR3–FR8, NFR2–NFR5, NFR10), `refined-mockups-questions.md` (Q3, Q4, Q7).

Định dạng mỗi component theo `component-spec-template.md`. Nhãn giao diện tiếng Anh; giải thích tiếng Việt.

## 0. Mẫu tương tác dùng chung

| Mẫu | Quy tắc | Nguồn |
|---|---|---|
| Phản hồi thành công | `Toast` (sonner) ở góc dưới phải, hoặc trên cùng nếu là điện thoại. Tự ẩn sau 3 giây. Có `role="status"`. | Q7 |
| Lỗi | Hiện tại chỗ: dưới ô nhập, trong giỏ, trên thẻ hoặc trong hộp thoại. Không tự ẩn, trừ lỗi trên thẻ bếp (ẩn sau 5 giây). Có `role="alert"`. | Q7 |
| Xác nhận | `AlertDialog` cho các thao tác: gửi đơn, hủy món, xóa dòng giỏ, checkout, đổi vai trò, xóa bản ghi. Focus mặc định nằm ở nút an toàn (Cancel). | Q7, NFR10 |
| Chống bấm hai lần | Sau khi bấm, nút chính bị tắt và đổi nhãn sang dạng "...ing". Mỗi yêu cầu kèm khóa idempotency. | NFR4, AC3.3.2 |
| Cập nhật realtime | Thay đổi từ SSE được áp ngay lên UI. Dòng thay đổi sáng nền `accent` trong 2 giây. Thông báo đọc qua `aria-live="polite"`. | FR6.1, NFR2 |
| Mất kết nối | Sau 2 giây không có kết nối thì hiện dải "Reconnecting...". Trong lúc mất kết nối vẫn xem được; mọi thao tác ghi được gửi đi khi bấm. Nếu gửi lỗi mạng thì hiện lỗi tại chỗ kèm `[Try again]`, và dữ liệu vừa nhập được giữ. Khi kết nối lại thì tải lại toàn bộ trạng thái rồi mới nhận sự kiện mới, nên không thiếu và không trùng dữ liệu. | FR6.2, FR6.3, NFR3 |
| Xung đột phiên bản | Khi máy chủ trả "đã đổi", UI tải lại dữ liệu mới nhất, giữ ngữ cảnh và báo tại chỗ ("Cart changed, please review", "Order changed, please review"). | FR4.10, FR8.7 |
| Mất quyền | Nhận sự kiện phiên đóng, hoặc máy chủ trả "phiên đã đóng", thì khách chuyển sang C6 và phục vụ thấy lỗi tại chỗ "This session is closed". | FR3.8, FR6.3, AC5.1.4 |

---

## 1. DishCard (thẻ món của khách)

| Field | Value |
|---|---|
| Component | DishCard |
| Description | Hiện một món trong menu khách và thêm nhanh 1 phần vào giỏ |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| default | Ảnh, tên, mô tả 2 dòng, giá, các nhãn, nút `+` | món đang bán |
| hover | Nền `accent/50`; con trỏ dạng tay trên vùng thẻ | mouseover |
| focus | `ring-2 ring-ring` trên thẻ; nút `+` có focus riêng | Tab |
| disabled | `opacity-50`, `Badge` "Sold out", nút `+` bị tắt; vẫn mở xem chi tiết được | `soldOut=true` (FR9.4) |
| loading | Nút `+` hiện spinner trong lúc thêm | đang gọi thêm vào giỏ |
| error | Lỗi tại chỗ dưới thẻ: "Could not add, try again" | lỗi mạng |
| empty | Không áp dụng; danh sách rỗng dùng trạng thái empty của C1 | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| dish | object | yes | — | id, name, description, price, originalPrice, discountPct, kcal, imageUrl, badges |
| soldOut | boolean | no | false | Tắt nút thêm |
| layout | "row" \| "tile" | no | "row" | "row" trên điện thoại, "tile" trong carousel màn rộng |
| onAdd | function | yes | — | Thêm 1 phần |
| onOpen | function | yes | — | Mở C2 |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | layout "row": ảnh 88 px bên trái |
| tablet (768–1024px) | layout "tile": ảnh 4:3 phía trên, lưới 2×2 mỗi trang |
| desktop (>1024px) | layout "tile", lưới 3×2 mỗi trang |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `article`, có `aria-labelledby` trỏ tới tên món |
| Keyboard interaction | Enter trên thẻ mở C2; Tab tới nút `+`, Enter/Space để thêm |
| Label / aria-label | Nút `+`: "Add Pho Bo"; nút bị tắt: "Pho Bo is sold out" |
| Contrast ratio | Văn bản 4.5:1 theo token mặc định; nhãn có chữ, không chỉ dùng màu |
| Screen reader | Thêm thành công: toast "Added Pho Bo" (`role=status`) |
| Focus management | Thêm xong: focus ở lại nút `+` |

### Usage Example

```
<DishCard dish={dish} soldOut={dish.soldOut} layout="row" onAdd={add} onOpen={openDetail} />
```

---

## 2. SharedCart (giỏ chung)

| Field | Value |
|---|---|
| Component | SharedCart |
| Description | Giỏ dùng chung của một phiên: sửa số lượng, xóa dòng, gửi đơn |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default | Danh sách dòng, gợi ý món kèm, tổng tiền, nút Send | giỏ có món |
| focus | Focus lần lượt qua từng dòng rồi tới Send | Tab |
| disabled | Send bị tắt | giỏ có dòng không còn bán, hoặc đang gửi |
| loading | "Sending..." | sau khi xác nhận gửi |
| error | `Alert` tại chỗ trên nút Send: "Cart changed, please review" hoặc "Order not sent. Please try again." | xung đột phiên bản / lỗi mạng (FR4.10) |
| empty | "Your cart is empty." + `[Browse menu]` | không có dòng |

### Quy tắc tương tác

1. **Cập nhật từ máy khác:** sửa số lượng, thêm hoặc xóa dòng ở một máy thì mọi máy trong phiên thấy thay đổi trong ≤ 2 giây (AC3.2.1). Dòng vừa đổi sáng lên.
2. **Hai máy cùng sửa một dòng:** giá trị tới máy chủ sau cùng được giữ, và mọi máy hiện cùng một giá trị (AC3.2.3).
3. **Xóa và sửa cùng lúc:** một máy xóa dòng trong khi máy khác đang sửa dòng đó.
   - Thao tác tới máy chủ trước có hiệu lực.
   - Nếu dòng đã bị xóa, máy kia thấy lỗi tại chỗ "This item was removed by another device".
4. **Bấm `[-]` khi số lượng là 1:** hỏi xác nhận xóa dòng; không có số lượng 0.
5. **Gửi đơn:**
   1. Mở `AlertDialog` "Send N items to the kitchen?".
   2. Bấm Send thì gửi kèm phiên bản giỏ.
   3. Máy chủ trả "đã đổi": tải lại giỏ và báo tại chỗ "Cart changed, please review" (AC3.3.5).
   4. Thành công: hiện toast "Order sent", số trên nút History tăng, và giỏ trống trên mọi máy của phiên (AC3.3.1).

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| sessionId | string | yes | — | Phiên đang dùng |
| mode | "guest" \| "staff" | no | "guest" | "staff" khi phục vụ đặt hộ (FR7.2) |
| onSent | function | no | — | Gọi sau khi gửi thành công |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | `Drawer` mở từ thanh giỏ ở đáy màn |
| tablet (768–1024px) | Phần trên của cột phải, luôn hiện khi có món |
| desktop (>1024px) | Như tablet, cột rộng 360–400 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Điện thoại: `dialog` có nhãn "Your order"; màn rộng: `complementary` |
| Keyboard interaction | Tab qua `[-]`, `[+]`, xóa của từng dòng; Esc đóng `Drawer` |
| Label / aria-label | "Decrease Pho Bo", "Increase Pho Bo", "Remove Pho Bo" |
| Contrast ratio | Theo token mặc định |
| Screen reader | Tổng tiền là vùng `aria-live="polite"`, được đọc lại khi đổi |
| Focus management | Mở `Drawer`: focus vào dòng đầu. Xóa một dòng: focus sang dòng kế tiếp, hoặc sang Send nếu không còn dòng |

### Usage Example

```
<SharedCart sessionId={sid} mode="guest" onSent={refreshHistory} />
```

---

## 3. KitchenOrderCard và KitchenBoard

| Field | Value |
|---|---|
| Component | KitchenOrderCard (trong KitchenBoard) |
| Description | Một đơn của một bàn/phiên; chuyển trạng thái từng món, chuyển cả thẻ, kéo thả |
| Category | input |

### Quy tắc tương tác (Q3: A + C)

| Thao tác | Kết quả | Nguồn |
|---|---|---|
| Bấm nút bước kế tiếp trên một dòng món | Chỉ món đó tiến một bước: New → Cooking → Ready → Served | FR5.2 |
| Bấm "All → <bước>" | Mọi món của thẻ đang ở trạng thái của cột tiến một bước | FR5.2 |
| Kéo cả thẻ sang cột kế tiếp | Như bấm "All →" | Q3 |
| Kéo một dòng món sang cột kế tiếp | Như bấm nút của dòng đó | Q3 |
| Kéo hoặc thả vào cột không phải cột kế tiếp | Không có tác dụng; thẻ quay về chỗ cũ trong 200 ms | FR5.4 |
| Menu `..` → "Back one step" | Lùi một bước. Bếp lùi được Ready → Cooking và Served → Ready. Phục vụ chỉ lùi Served → Ready | FR5.4, AC4.2.1, AC4.2.2 |
| Menu `..` → "Remake" | Món Ready hoặc Served về Cooking, số lần làm lại +1. Có `AlertDialog` xác nhận | FR5.5, AC4.2.3 |
| Thẻ đổi cột | Thẻ nằm ở cột của trạng thái thấp nhất trong các món chưa hủy | FR5.3 |

### States

| State | Description | Trigger |
|---|---|---|
| default | Tiêu đề (bàn/phiên, giờ, người đặt), các dòng món, nút "All →" | đơn có món chưa hủy |
| hover | Thẻ nổi lên với `shadow-md`; con trỏ dạng bàn tay nắm | mouseover |
| focus | `ring-2`; Space để bắt đầu kéo bằng bàn phím (dnd-kit keyboard sensor) | Tab |
| disabled | Không có nút và không kéo được | Quản lý mở K1 (AC4.1.6) |
| loading | Nút vừa bấm hiện spinner; thẻ đứng yên tới khi máy chủ trả lời | đang gửi |
| error | Thẻ về vị trí đúng; dòng lỗi "Already Ready — updated by another device" trong 5 giây | bị từ chối (FR5.6) |
| empty | Không hiện thẻ | mọi món đã hủy (AC4.1.4) |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| order | object | yes | — | id, table, session, createdAt, placedBy, takeAway, items[] |
| column | "new" \| "cooking" \| "ready" \| "served" | yes | — | Cột hiện tại |
| canAct | boolean | yes | — | false khi vai trò là Quản lý |
| onAdvanceItem | function | yes | — | itemId |
| onAdvanceAll | function | yes | — | orderId, fromStatus |
| onRollback / onRemake | function | yes | — | itemId |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Không hỗ trợ cho bếp. Nếu mở thì hiện `Tabs` theo cột, không kéo thả |
| tablet (768–1024px) | 2 cột hiện cùng lúc, cuộn ngang |
| desktop (≥1280px ngang) | 4 cột, chữ lớn |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Mỗi cột là `region` có nhãn ("New, 2 orders"); thẻ là `article` |
| Keyboard interaction | Mọi việc làm được bằng nút. Kéo thả bằng bàn phím: Space nhấc thẻ, → sang cột kế, Space thả, Esc hủy |
| Label / aria-label | "Start cooking Tra Da, Table 1-A"; "Move all items of Table 1-A to Cooking" |
| Contrast ratio | Theo token; trạng thái có chữ |
| Screen reader | Đơn mới: "New order Table 1-A, 2 items" (polite). Kéo thả: dnd-kit đọc vị trí hiện tại và vị trí thả |
| Focus management | Thẻ đổi cột: focus đi theo thẻ |

### Usage Example

```
<KitchenOrderCard order={o} column="new" canAct={role === "kitchen"} onAdvanceItem={advance} onAdvanceAll={advanceAll} />
```

---

## 4. CheckoutDialog

| Field | Value |
|---|---|
| Component | CheckoutDialog |
| Description | Checkout một phiên theo 2 bước; xử lý món chưa phục vụ |
| Category | input |

### Quy tắc tương tác

1. **Mở hộp thoại:** tải danh sách món và phiên bản đơn của phiên.
2. **Bước 1:** xem tổng và thanh toán "Cash at counter".
   - Không còn món chưa phục vụ: nút chính là `[Confirm checkout]`.
   - Còn món chưa phục vụ: nút chính là `[Resolve items >]`.
3. **Bước 2:** chọn cho mỗi món chưa phục vụ một trong Take away, Cancel, Wait.
   - Chưa chọn đủ thì nút chính bị tắt.
   - Có ít nhất một món chọn Wait thì nút chính là `[Keep session open]`. Bấm vào thì đóng hộp thoại, không áp dụng lựa chọn nào, và hiện toast "Checkout cancelled, session still open" (AC6.2.2).
4. **Xác nhận:** `[Confirm checkout]` mở `AlertDialog` có tổng tiền, rồi gửi kèm phiên bản đơn.
   - Máy chủ trả "đã đổi": quay về bước 1 với dữ liệu mới và báo "Order changed, please review" (AC6.2.4).
   - Lỗi khác: "Checkout failed. Nothing was changed." (AC6.1.5).
5. **Trong lúc mở:** sự kiện realtime cập nhật trạng thái món. Món vừa sang Served tự rời khỏi bước 2 (AC6.2.3).

### States

| State | Description | Trigger |
|---|---|---|
| default | Bước 1 | mở |
| loading | "Calculating total..." / "Closing session..." | tải / gửi |
| error | `Alert` tại chỗ trong hộp thoại | xung đột hoặc lỗi |
| empty | Phiên không có đơn: tổng 0 ₫, nút `[Close session]` | AC6.1.4 |
| disabled | Nút chính bị tắt khi bước 2 chưa chọn đủ | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| sessionId | string | yes | — | Phiên checkout |
| onClosed | function | yes | — | Gọi sau khi phiên đóng |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Không hỗ trợ (chỉ quản lý dùng, trên máy tính) |
| tablet (768–1024px) | `Dialog` rộng 90vw |
| desktop (>1024px) | `Dialog` rộng 560 px |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog` có tiêu đề "Checkout - Table 1 / Session A" |
| Keyboard interaction | Mũi tên chọn trong `RadioGroup`; Tab giữa các món; Esc đóng (không thay đổi gì) |
| Label / aria-label | Mỗi `RadioGroup` có nhãn là tên món × số lượng |
| Contrast ratio | Theo token; cảnh báo có biểu tượng kèm chữ |
| Screen reader | Tổng mới được đọc khi đổi lựa chọn (polite) |
| Focus management | Bước 2: focus vào nhóm lựa chọn đầu. Đóng: focus về nút `[Checkout]` |

### Usage Example

```
<CheckoutDialog sessionId={sid} onClosed={() => toast("Session A closed")} />
```

---

## 5. QrPanel (dùng cho M2 và C7)

| Field | Value |
|---|---|
| Component | QrPanel |
| Description | Hiện QR dùng một lần của phiên, đếm ngược 15 phút, tạo mã mới |
| Category | display |

### Quy tắc tương tác

- **Tạo mã:** mở panel thì gọi máy chủ để tạo mã mới; QR được vẽ ở máy khách (FR3.2, FR3.5).
- **Đếm ngược:** từ 15:00 tới 0:00. Tại 0:00, QR mờ và hiện "Expired"; hết hạn được tính đúng tại mốc 15:00 (AC2.2.2).
- **`[New QR]` / `[New code]`:** tạo thêm mã. Mã cũ chưa dùng vẫn còn hiệu lực, và không ai đang trong phiên bị đẩy ra (AC2.3.2).
- **Mã được dùng khi panel đang mở:** hiện "Used — create a new code to invite someone else".

### States

| State | Description | Trigger |
|---|---|---|
| default | QR + đếm ngược | mã còn hạn |
| loading | Khung trống "Generating..." | đang tạo |
| error | "Could not create the QR code." + `[Try again]` | lỗi |
| disabled | Phiên đã đóng: không tạo được, "This session is closed" | AC2.3.3 |
| empty | Không áp dụng | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| sessionId | string | yes | — | Phiên |
| size | "fullscreen" \| "sheet" | no | "sheet" | M2 dùng "fullscreen" |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | `Drawer`, QR 240 px |
| tablet (768–1024px) | `Dialog`, QR 280 px |
| desktop (>1024px) | M2 toàn màn hình, QR 60vmin |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `img` có nhãn "QR code for Table 1 Session A" |
| Keyboard interaction | Tab tới `[New QR]` và `[Done]` |
| Label / aria-label | Đếm ngược có nhãn "Expires in 14 minutes 52 seconds" |
| Contrast ratio | QR đen trên nền trắng cố định ở cả hai theme |
| Screen reader | Chỉ đọc ở các mốc 5 phút, 1 phút và lúc hết hạn |
| Focus management | Mở: focus vào `[Done]` hoặc `[x]` |

### Usage Example

```
<QrPanel sessionId={sid} size="fullscreen" />
```

---

## 6. ConnectionBanner

| Field | Value |
|---|---|
| Component | ConnectionBanner |
| Description | Báo mất hoặc có lại kết nối realtime trên C1, C4, K1, W1, M1 |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| default | Ẩn | SSE đang kết nối |
| loading | "Reconnecting..." kèm spinner | mất kết nối > 2 giây |
| error | Sau 30 giây vẫn mất: "Connection lost. Check your network." + `[Retry now]` | quá 30 giây |
| empty | Không áp dụng | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| status | "open" \| "reconnecting" \| "lost" | yes | — | Từ hook SSE dùng chung |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Dải rộng hết màn, dưới header |
| tablet / desktop | Như trên; trên K1 có thêm chỉ báo `● Live` ở header |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `status` |
| Keyboard interaction | `[Retry now]` truy cập được bằng Tab |
| Label / aria-label | Chữ hiển thị là nhãn |
| Contrast ratio | Theo token `warning` |
| Screen reader | Đọc khi đổi trạng thái (polite) |
| Focus management | Không lấy focus |

### Usage Example

```
<ConnectionBanner status={sse.status} />
```

## Assumptions & Open Questions

- [assumption] Kéo thả trên bảng bếp dùng `@dnd-kit` vì thư viện này có sẵn chế độ bàn phím và thông báo cho trình đọc màn hình.
- [assumption] Lỗi trên thẻ bếp tự ẩn sau 5 giây, khác quy tắc chung "lỗi không tự ẩn" của Q7. Lý do: bảng bếp phải gọn, và thẻ đã về trạng thái đúng nên không còn việc gì để sửa.
- [assumption] Trong lúc mất kết nối, thao tác ghi không được xếp hàng chờ ngoại tuyến. Thao tác lỗi mạng được báo tại chỗ để người dùng bấm lại. Cách này đơn giản và tránh gửi trùng.
