# Mockups (mức chi tiết) — Demo đặt món tại bàn

Đầu vào:
- Rough Mockups: `wireframes.md`, `user-flow.md`;
- `stories.md` (US1.1–US9.3);
- `requirements.md` (FR1–FR15, NFR1–NFR16);
- `team-practices.md`;
- `refined-mockups-questions.md` (Q1–Q7, đã xác nhận tóm tắt).

## Quy ước

- **Mức chi tiết:** mỗi màn ghi bố cục theo breakpoint, component shadcn/ui cho từng vùng, token (xem `design-system-mapping.md`), story và AC liên quan.
- **Khung vẽ:**
  - Khung ASCII chỉ thể hiện bố cục.
  - Màu và chữ ghi bằng tên token, ví dụ `primary` hoặc `muted-foreground`.
- **Nhãn giao diện:** tiếng Anh. Phần giải thích viết tiếng Việt.
- **Tiền:** hiển thị qua hàm dùng chung `formatMoney()`; mặc định là `85,000 ₫` (Q5).
- **Theme:**
  - Theo theme sáng hoặc tối của thiết bị, trên mọi màn kể cả bảng bếp (Q2).
  - Mọi khung dưới đây dùng được ở cả hai theme vì chỉ tham chiếu token.
- **Thông báo (Q7):**
  - Thành công: `Toast` (sonner) tự ẩn sau 3 giây.
  - Lỗi: hiện tại chỗ và không tự ẩn.
  - Thao tác không đảo ngược được: `AlertDialog`.
- **Breakpoint (Q6):**

  | Mốc | Bố cục |
  |---|---|
  | `base` < 768 px | 1 cột |
  | `md` ≥ 768 px | khách 2 cột |
  | `lg` ≥ 1024 px | quản lý có menu trái |
  | `xl` ≥ 1280 px, màn ngang | bếp 4 cột |

- **Trạng thái:** các bảng trạng thái (loading, empty, error, success, partial) ở `wireframes.md` vẫn áp dụng. Ở đây chỉ ghi phần thay đổi hoặc bổ sung.

## Thay đổi so với wireframe

| Điểm | Wireframe | Mockup | Nguồn |
|---|---|---|---|
| Theme | Chưa nói | Theme mặc định shadcn/ui; màu chính lấy từ cài đặt quán; sáng hoặc tối theo thiết bị | Q1, Q2, FR10.1 |
| Tiền | `85,000 VND` | `85,000 ₫` qua `formatMoney()` | Q5 |
| Mời bạn cùng bàn | Chưa có trên màn khách | Mục "Invite" trong menu `...` ở header của C1 và C1w, mở sheet C7 | Q4, US2.3, FR3.5 |
| Bảng bếp | Nút chuyển trên thẻ | Mỗi món có nút bước kế tiếp. Thẻ có nút "All →". Kéo thả thẻ hoặc món sang cột kế tiếp. Lùi và Remake nằm trong menu `...` của món | Q3, FR5.1–FR5.7 |
| Giỏ | Chỉ có `[-]` `[+]` | Thêm nút xóa dòng (biểu tượng thùng rác). Bấm `[-]` khi còn 1 thì hỏi xóa dòng | US3.2 |
| QR (M2) | Nút `Regenerate QR` vô hiệu mã cũ | Nút đổi thành `New QR`; mã cũ chưa dùng vẫn còn hiệu lực tới khi hết 15 phút. Đếm ngược 15:00 | FR3.3, FR3.5–FR3.7 |
| Thẻ món của khách | Nút `[ - ]` khi hết hàng | Nút thêm bị tắt. Có `Badge` chữ "Sold out" | FR9.4, NFR10 |

---

## 1. Khung chung

### 1.1 Header nhân viên (`lg` trở lên)

```
+----------------------------------------------------------------------------------+
| [logo 32] Shop name (font-semibold)          Role: Name (muted)   [Avatar menu v] |
+----------------------------------------------------------------------------------+
```

- **Component:** `header` dính trên cùng, cao 56 px, có `border-b`.
- **Logo:** `Avatar` 32 px. Khi không có logo, hiện chữ cái đầu của tên quán (FR10.3).
- **`[Avatar menu v]`:** `DropdownMenu` gồm "Log out". Tên vai trò hiện ở đây.
- **Menu trái của quản lý:** `Sidebar` rộng 240 px, gồm Tables, Menu, Ingredients, Tables setup, Settings.
  - Từ 1024 px trở lên: hiện cố định.
  - Hẹp hơn: thu vào nút `☰` và mở bằng `Sheet` từ bên trái.

### 1.2 Dải trạng thái kết nối (dùng chung)

```
+------------------------------------------------------------+
| (spinner) Reconnecting... statuses may be out of date      |
+------------------------------------------------------------+
```

- **Component:** `Alert` loại `warning`, nằm ngay dưới header, có `role="status"`.
- **Khi nào hiện:** chỉ khi SSE mất kết nối quá 2 giây, để tránh nhấp nháy.
- **Khi kết nối lại:** dải tự ẩn và hiện toast "Back online" (FR6.2, FR6.3, US4.3).

---

## 2. Khách hàng

### C1 — Menu, điện thoại (`base`)

Story: US3.1, US3.2, US2.3, US7.1, US7.2, US9.1.

```
+------------------------------------------+
| [logo] Shop name          [History 3] [...]|  <- header dính, 56px
| Table 1 · Session A                      |  <- text-sm muted
+------------------------------------------+
| [Search dishes______________________]    |  <- Input + icon search
| <All> <Best Pick> <Most Ordered> <Mains> > |  <- ToggleGroup cuộn ngang
+------------------------------------------+
| Suggested for you                        |  <- ẩn khi không có dữ liệu
| [card 140] [card 140] [card 140] ->      |  <- ScrollArea ngang
+------------------------------------------+
| NOODLE SOUPS                             |  <- tiêu đề nhóm, dính khi cuộn
| +--------+ Pho Bo           [-15%]       |
| | 88x88  | Beef noodle soup, herbs...    |  <- line-clamp-2
| | img    | 85,000 ₫  ~100,000 ₫~         |
| +--------+ 450 kcal [Best Pick]     (+)  |  <- nút + 44x44
|------------------------------------------|
| +--------+ Bun Cha                       |
| | img    | 75,000 ₫          [Sold out]  |  <- opacity-50, nút + tắt
| +--------+                          (+)  |
+------------------------------------------+
|                                    (AI)  |  <- FAB 56px, cách đáy 88px
| [ View cart · 2 items · 160,000 ₫   > ]  |  <- thanh dính đáy, 56px
+------------------------------------------+
```

- **Menu `[...]`:** `DropdownMenu` gồm:
  - "Invite someone": mở C7 (Q4, US2.3);
  - "Session info": bàn, phiên, giờ mở.
- **Danh sách món:** mỗi món là một `Card` nằm ngang.
  - Ảnh tỉ lệ 1:1, `rounded-md`. Khi không có ảnh, ô `muted` hiện chữ cái đầu của tên món (FR9.3).
  - Nhãn giảm giá: `Badge` (destructive).
  - Best Pick và Most Ordered: `Badge` (secondary), có chữ chứ không chỉ dùng màu (NFR10).
- **Nhóm món:** `ToggleGroup` chọn một. Chọn một nhóm thì cuộn tới tiêu đề nhóm đó.
- **Tìm món:** lọc ngay khi gõ, trễ 150 ms. Không phân biệt hoa thường (AC3.1.4).
- **Thanh giỏ:** `Button` cỡ lg, rộng hết màn, màu `primary`. Chỉ hiện khi giỏ có món. Số món và tổng tiền cập nhật realtime khi điện thoại khác sửa giỏ (AC3.2.1).
- **Nút AI:** `Button` tròn, biểu tượng sparkles, có `aria-label="Open AI assistant"`. Chỉ hiện khi bật IB-15 (FR13.1).
- **Thêm món:** bấm `(+)` thì thêm 1 phần và hiện toast "Added Pho Bo".

### C1w — Menu, màn rộng (`md` trở lên)

```
+-----------------------------------------------------------------------------------------+
| [logo] Shop name   Table 1 · Session A     [Search________]  [AI]  [History] [...]      |
+---------------------------------------------------------+-------------------------------+
| <All><Best Pick><Most Ordered><Mains><Noodle>...         | YOUR ORDER        2 devices  |
| Suggested: [Pho Bo] [Bun Cha] [Goi Cuon]                | Pho Bo   [-] 2 [+] [trash]    |
+---------------------------------------------------------+   170,000 ₫  · note           |
|  (<)  +-----------+ +-----------+ +-----------+   (>)    | Tra Da   [-] 1 [+] [trash]    |
|       | img 4:3   | | img 4:3   | | img 4:3   |          |    10,000 ₫                   |
|       | Pho Bo    | | Bun Cha   | | Goi Cuon  |          | Often ordered together        |
|       | 85,000 ₫  | | 75,000 ₫  | | 30,000 ₫  |          | [Tra Da +] [Goi Cuon +]       |
|       |      (+)  | | Sold out  | |      (+)  |          | Total             180,000 ₫   |
|       +-----------+ +-----------+ +-----------+          | [ Send order to kitchen ]     |
|       (2 hàng x 3 cột ở 1024px; 2 x 2 ở 768px)           +-------------------------------+
|                 ( 1 ) 2 3                                | HISTORY                       |
|                                                          | ...như C4                     |
+---------------------------------------------------------+-------------------------------+
```

- **Tỉ lệ cột:** cột trái `flex-1`, cột phải rộng cố định 360 px (từ 1280 px là 400 px).
- **Carousel:** `Carousel` (Embla) có nút `<` `>` và `Pagination` số trang.
  - Vuốt được trên màn cảm ứng.
  - Phím `←` `→` chuyển trang khi focus nằm trong carousel (AC3.1.5).
- **Cột phải:** `ScrollArea`. Khi giỏ rỗng, History chiếm cả cột.

### C2 — Chi tiết món

- **Component:**
  - Điện thoại: `Drawer` (vaul) trượt từ dưới lên, cao tối đa 90vh.
  - Từ 768 px trở lên: `Dialog` rộng 480 px.
- **Bố cục:** từ trên xuống gồm
  1. ảnh 16:9;
  2. tên (h2) và các nhãn;
  3. giá;
  4. mô tả;
  5. Ingredients (chỉ hiện khi có IB-14);
  6. `Textarea` ghi chú, tối đa 200 ký tự, có bộ đếm ký tự;
  7. ô số lượng `[-] n [+]` trong khoảng 1–20 (AC3.1.2);
  8. nút chính "Add to cart · 170,000 ₫".
- **Món vừa bị ẩn hoặc Sold out khi đang mở:** nút chính bị tắt, kèm `Alert` tại chỗ "This dish is no longer available."

### C3 — Giỏ hàng (điện thoại)

```
+------------------------------------------+
| Your order · Table 1 / Session A    [x]  |
| Shared with 2 devices                    |  <- text-xs muted
|------------------------------------------|
| Pho Bo                      170,000 ₫    |
|  note: less spicy                        |
|  [-] 2 [+]                     [trash]   |
| Tra Da                       10,000 ₫    |
|  [-] 1 [+]                     [trash]   |
|------------------------------------------|
| Often ordered together                   |
| [Goi Cuon +] [Che +]                     |
|------------------------------------------|
| Total                       180,000 ₫    |
| [ Send order to kitchen ]                |
+------------------------------------------+
```

- **Component:** `Drawer`. Mỗi dòng giỏ là một khối có nút số lượng và nút xóa `Button` (ghost, icon) có `aria-label="Remove Pho Bo"`.
- **Bấm `[-]` khi số lượng là 1:** mở `AlertDialog` "Remove Pho Bo from the order?".
- **Send:**
  - Mở `AlertDialog` "Send 3 items to the kitchen?" với `[Cancel]` và `[Send]`.
  - Trong lúc gửi: nút ghi "Sending..." và bị tắt (AC3.3.2).
  - Thành công: toast "Order sent", giỏ trống trên mọi máy của phiên (AC3.3.1).
- **Lỗi tại chỗ (Q7):**
  - Giỏ đã đổi trong lúc xác nhận: `Alert` "Cart changed, please review" ngay trên nút Send, và giỏ mới nhất được tải lại (AC3.3.5).
  - Món hết hàng hoặc bị ẩn: dòng đó có viền `destructive` và chữ "No longer available — remove to send". Nút Send bị tắt cho tới khi bỏ dòng (AC3.3.4).

### C4 — History

- **Component:**
  - Điện thoại: `Drawer`.
  - Màn rộng: phần dưới của cột phải.
- **Dòng món:** giờ đặt, tên × số lượng, `Badge` trạng thái có chữ:

  | Trạng thái | Kiểu Badge |
  |---|---|
  | New | `outline` |
  | Cooking | `secondary` |
  | Ready | `default` |
  | Served | `muted` |
  | Cancelled | gạch ngang |

- **Sắp xếp:** món chưa phục vụ từ cũ tới mới; món Served nằm cuối (AC3.4.1).
- **Hủy món:** chỉ món đang New có nút "Cancel" (ghost, nhỏ). Bấm vào thì mở `AlertDialog` "Cancel Tra Da x1?" (AC3.4.3, AC3.4.4).
  - Nếu bếp đã chuyển món trước: lỗi tại chỗ ngay trên dòng đó, "This item is already Cooking" (AC3.4.5).
- **Tổng tạm tính:** ở cuối, không tính món đã hủy.
- **Trạng thái đổi:** dòng sáng nền `accent` trong 2 giây và được đọc qua `aria-live="polite"`.

### C5 — Trợ lý AI (IB-15, Should)

- **Component:**
  - Điện thoại: `Drawer` cao 90vh.
  - Màn rộng: `Sheet` từ bên phải, rộng 420 px.
- **Tin nhắn:** tin của AI căn trái trên nền `muted`; tin của khách căn phải trên nền `primary`.
- **Thẻ gợi ý:** `Card` gồm tên, số lượng, giá, lý do, `[Confirm & add]` (primary) và `[Skip]` (ghost) (AC9.1.1, AC9.1.2).
- **Trong lúc chờ:** tin của AI hiện "Thinking..." kèm 3 chấm nhảy, và nút Send bị tắt (AC9.1.3).
- **Ô nhập:**
  - `Textarea` tự giãn tối đa 4 dòng.
  - Nút mic (Could) bị tắt khi trình duyệt không hỗ trợ, kèm dòng chữ cố định "Voice input is not supported on this device" (AC9.2.2).

### C6 — Phiên đã đóng / QR không hợp lệ

- **Bố cục:** trang một cột ở giữa màn, rộng tối đa 400 px, gồm logo 64 px, h1, đoạn mô tả, số điện thoại và địa chỉ của quán (ẩn khi trống, AC1.2.4).
- **Thông điệp theo trường hợp:**

  | Trường hợp | h1 | Mô tả |
  |---|---|---|
  | Phiên đã checkout | Session closed | This table session has ended. Please ask staff for help. |
  | Mã đã dùng hoặc hết hạn | QR code not valid | This QR code is not valid. Please ask staff or a friend at your table for a new one. |
  | Thua khi hai máy cùng dùng một mã (FR3.9) | QR code not valid | This QR code has already been used. Please ask for a new one. |

- **Focus:** khi màn hiện, focus chuyển vào h1.

### C7 — Mời người vào phiên (mới, Q4)

```
+------------------------------------------+
| Invite to Table 1 · Session A       [x]  |
|                                          |
|          +--------------------+          |
|          |     QR 240x240     |          |
|          +--------------------+          |
|   Scan to join this session              |
|   One-time code · expires in 14:52       |
|   [ New code ]                           |
+------------------------------------------+
```

- **Component:** `Drawer` trên điện thoại, `Dialog` trên màn rộng.
- **QR:** sinh ở máy khách từ mã nhận được từ máy chủ, nền trắng cố định ở cả hai theme để máy quét đọc được.
- **Hết 15 phút:** QR mờ, chữ "Expired", nút `[New code]` (FR3.5, FR3.6).
- **Phiên đã đóng:** mục Invite bị tắt. Gọi trực tiếp thì máy chủ từ chối (AC2.3.3).

---

## 3. Nhân viên

### S1 — Đăng nhập

- **Bố cục:** `Card` rộng 400 px ở giữa màn gồm logo, h1 "Staff sign in", các ô `Input` có `Label`, và nút Sign in rộng hết thẻ.
- **Lỗi sai thông tin:** `Alert` (destructive) phía trên form, "Wrong username or password." (AC1.1.2).
- **Hết phiên đăng nhập:** `Dialog` "Session expired — sign in again" chứa form S1 rút gọn. Dữ liệu form đang nhập dở được giữ (AC1.1.4).

### M1 — Bàn và phiên (`lg` trở lên)

```
+--------+------------------------------------------------------------------------+
|Sidebar | Tables & sessions                [All | Open | Free]    [Search____]   |
|        |------------------------------------------------------------------------|
|        | +------------------+ +------------------+ +------------------+         |
|        | | Table 1    4 seats| | Table 2          | | Table 3          |         |
|        | | ● A  2 orders     | | Free             | | ● A  1 order     |         |
|        | |      255,000 ₫    | |                  | |      90,000 ₫    |         |
|        | | ● B  0 orders     | |                  | |                  |         |
|        | | [+ Session]       | | [+ Session]      | | [+ Session]      |         |
|        | +------------------+ +------------------+ +------------------+         |
|        |  (lưới auto-fill, mỗi thẻ tối thiểu 220px)                             |
+--------+---------------------------------------+--------------------------------+
                                                  | Sheet phải 480px khi chọn phiên |
                                                  | Table 1 · Session A             |
                                                  | Opened 11:40 · 2 devices        |
                                                  | Items (C4 dạng bảng)            |
                                                  | [Invite QR] [Order for guest]   |
                                                  | [Checkout]                      |
                                                  +---------------------------------+
```

- **Thẻ bàn:** `Card`. Mỗi phiên là một dòng có thể bấm, có dấu `●` kèm chữ trạng thái ("Open"), nên không chỉ dựa vào màu.
- **Chi tiết phiên:** `Sheet` bên phải, cập nhật realtime (FR6.1).
- **`[+ Session]`:** tạo phiên rồi mở M2 ngay (AC2.1.1).

### M2 — QR toàn màn hình

- **Component:** `Dialog` toàn màn hình, nền `background`. QR rộng 60vmin, khung trắng cố định.
- **Chữ:** tiêu đề "Table 1 · Session A" (text-4xl) và dòng "Scan to view the menu and order".
- **Đếm ngược:** 15:00 → 0:00 dạng `mm:ss`, cập nhật mỗi giây. Thông báo cho trình đọc màn hình chỉ phát ở các mốc 5 phút và 1 phút.
- **Nút:**
  - `[New QR]`: tạo mã mới; mã cũ chưa dùng vẫn còn hiệu lực tới khi hết hạn (FR3.5).
  - `[Done]`: đóng màn QR.
- **Hết hạn:** QR mờ 30% và hiện chữ "Expired".

### M3 — Checkout

- **Component:** `Dialog` rộng 560 px, có 2 bước, thanh tiến trình "Step 1 of 2" bằng chữ.
- **Bước 1:**
  - `Table` món gồm các cột Item, Status (`Badge`), Amount.
  - Dòng tổng in đậm; dòng "Payment: Cash at counter".
  - Khi còn món chưa phục vụ: `Alert` (warning) "2 items are not served yet".
- **Bước 2:**
  - Mỗi món chưa phục vụ có một `RadioGroup` ngang gồm Take away, Cancel, Wait.
  - Tổng mới cập nhật ngay khi chọn.
  - Có món chọn Wait thì nút chính đổi thành `[Keep session open]` (variant `secondary`); ngược lại là `[Confirm checkout]` (variant `default`).
- **Confirm checkout:** mở `AlertDialog` "Close Session A and record 275,000 ₫ (cash)?". Thành công thì hiện toast "Session A closed · 275,000 ₫".
- **Lỗi tại chỗ:**
  - "Order changed, please review" kèm danh sách mới (AC6.2.4);
  - "Checkout failed. Nothing was changed." (AC6.1.5).

### M4 / M5 — Menu và form món

- **M4:**
  - `DataTable` (TanStack Table) gồm các cột ảnh 40 px, Name, Category, Price, Discount, Status, Actions.
  - Status dùng `Badge` có chữ: On sale, Sold out, Hidden.
  - Lọc theo nhóm; tìm theo tên.
- **M5:**
  - `Sheet` bên phải rộng 560 px chứa `Form` (react-hook-form + zod), lỗi hiện dưới từng ô.
  - Giới hạn: tên tối đa 80 ký tự, mô tả tối đa 500 ký tự, cả hai có bộ đếm (FR9.2).
  - Ảnh tải lên qua vùng thả hoặc nút; chỉ nhận JPEG, PNG, WebP, tối đa 5 MB (FR9.3).
  - Hai `Switch`: "Hidden" và "Sold out".
  - "Fill with AI" (Could): các ô do AI điền có `Badge` "AI suggested" (AC9.3.1).

### M6 — Nguyên liệu (Should)

- `DataTable` gồm Name, Unit, Used in.
- Tạo và sửa trong `Dialog`.
- Xóa nguyên liệu đang dùng: hiện lỗi tại chỗ trong `AlertDialog`, "Used in 2 dishes. Remove it from them first." (AC8.1.3).

### M7 — Thiết lập bàn

- `DataTable` gồm Name, Seats, Area.
- Tạo và sửa trong `Dialog` (FR2.1).
- Xóa: mở `AlertDialog`. Bàn có phiên mở thì báo "Close all sessions on this table first" (AC1.3.3).

### M8 — Cài đặt quán

- **Bố cục:**
  - `Form` 2 cột từ 1024 px trở lên.
  - Cột trái: các ô name, logo, phone, address, primary color.
  - Cột phải: xem trước trực tiếp gồm header khách thu nhỏ và một nút `primary`, cả sáng và tối.
- **Primary color:** `Input type="color"` và ô hex.
  - Kiểm tra độ tương phản giữa màu chính và `primary-foreground` ở cả hai theme.
  - Dưới 4.5:1 thì hiện `Alert` (warning) "Text on this color may be hard to read". Đây là cảnh báo, không chặn lưu.
- **Lưu thành công:** toast "Settings saved". Tên, logo và màu mới áp dụng ở mọi màn sau lần tải kế tiếp (AC1.2.2).

### W1 — Phục vụ (`base`)

```
+------------------------------------------+
| [logo] Shop name        Minh (Waiter) [v]|
+------------------------------------------+
| [ Ready to serve (2) ] [ Sessions ]      |  <- Tabs
|------------------------------------------|
| Table 1 · A    12:12                     |
| Goi Cuon x1                [Mark served] |  <- nút 44px
| Table 3 · A    12:14                     |
| Pho Bo x1                  [Mark served] |
+------------------------------------------+
```

- **Tabs:** mặc định mở "Ready to serve", vì đây là việc gấp nhất. Số món hiện trên tab và cập nhật realtime (AC5.2.1).
- **Tab Sessions:** mỗi phiên là một dòng, gồm số đơn và menu `...` với:
  - Order for guest;
  - Invite QR;
  - Mark sold out (mở danh sách món có `Switch`).
- **Chế độ đặt hộ:** dùng lại C1, thêm dải `Alert` (info) dính trên cùng "Ordering for Table 1 · B" kèm `[Change]` (AC5.1.2, AC5.1.3).
- **Lùi trạng thái:** món Served có menu `...` gồm "Back to Ready" và "Remake" (AC4.2.2, AC4.2.3).

### K1 — Bảng bếp (`xl`, màn ngang)

```
+-----------------------------------------------------------------------------------------------+
| [logo] Kitchen        12:15            ● Live                              Hoa (Kitchen) [v]  |
+-----------------------+-----------------------+-----------------------+-----------------------+
| NEW  (2)              | COOKING  (1)          | READY  (1)            | SERVED TODAY  (5)     |
|-----------------------|-----------------------|-----------------------|-----------------------|
| +-------------------+ | +-------------------+ | +-------------------+ | Table 2-A  11:50      |
| | Table 1-A   12:10 | | | Table 1-A   12:05 | | | Table 3-A   12:00 | | Table 1-B  11:45      |
| | by guest · 2 min  | | | by waiter Minh    | | | TAKE AWAY         | | (thu gọn, chỉ đọc)    |
| |-------------------| | |-------------------| | |-------------------| |                       |
| | Tra Da x1   [Cook]| | | Pho Bo x2  [Ready]| | | Goi Cuon x1       |                       |
| |   note: no ice [..]| | |  less spicy   [..]| | |       [Served] [..]|                      |
| | Che x2      [Cook]| | | Bun Cha x1  Ready | | +-------------------+ |                       |
| |              [..] | | |       (đã xong)   | |                       |                       |
| |  [ All → Cooking ]| | | [ All → Ready ]   | |                       |                       |
| +-------------------+ | +-------------------+ |                       |                       |
+-----------------------+-----------------------+-----------------------+-----------------------+
```

- **Cỡ chữ:** tên món 20 px, bàn/phiên 24 px, đọc được từ xa khoảng 2 m.
- **Thẻ đơn:** `Card`. Thẻ mới có viền `ring-2 ring-primary` trong 5 giây, kèm thông báo `aria-live` "New order Table 1-A".
- **Dòng món:**
  - Có nút bước kế tiếp (Cook, Ready, Served), cao 44 px.
  - Món đã ở trạng thái cao hơn cột của thẻ thì hiện chữ trạng thái thay cho nút.
  - Menu `[..]` của món gồm "Back one step" và "Remake" (FR5.4, FR5.5).
- **Nút "All → <bước kế>":** chuyển mọi món đang ở trạng thái của cột lên một bước.
- **Kéo thả (Q3):** `@dnd-kit`.
  - Kéo cả thẻ sang cột kế tiếp thì có tác dụng như "All →".
  - Kéo một dòng món sang cột kế tiếp thì chuyển riêng món đó.
  - Chỉ cột kế tiếp sáng lên làm vùng thả; thả vào cột khác thì thẻ quay về chỗ cũ.
  - Không kéo lùi; lùi chỉ làm qua menu.
- **Thao tác bị từ chối** (người khác đã chuyển trước, FR5.6): thẻ quay về vị trí đúng và hiện lỗi tại chỗ trên thẻ "Already Ready — updated by another device" trong 5 giây.
- **Món Take away:** `Badge` "TAKE AWAY" (FR8.6).
- **Cột Served today:** thu gọn, chỉ đọc. Bắt đầu lại từ 00:00 giờ Việt Nam (AC4.1.5).
- **Quản lý mở K1:** không có nút và không kéo thả được (AC4.1.6).
- **Chỉ báo kết nối:** `● Live` có chữ đi kèm. Khi mất kết nối, đổi thành `○ Reconnecting...` kèm dải chung.

### A1 — Tài khoản nhân viên

- **Bảng:** `DataTable` gồm Name, Username, Role, Status, Actions.
- **Cột Role:** `Select`. Đổi vai trò thì mở `AlertDialog` "Change Minh's role to Kitchen?" (AC1.5.2).
- **Super admin:** dòng Super admin bị khóa, có `Badge` "Owner" và không có `Select` (AC1.5.4).
- **Phạm vi vai trò:** quản lý chỉ thấy các vai trò Waiter và Kitchen trong `Select`.

## Assumptions & Open Questions

- [assumption] Kéo một dòng món riêng và kéo cả thẻ cùng dùng `@dnd-kit`. Trên màn cảm ứng của bếp, cần nhấn giữ 200 ms trước khi kéo để tránh kéo nhầm khi cuộn.
- [assumption] C7 là màn mới, tách khỏi M2 để khách tự mời người vào phiên. Màn này dùng chung component `QrPanel` với M2.
- [assumption] Đề xuất hai mục backlog mới để Delivery Planning ghi nhận:
  - BL-12: theme theo quán và theo sự kiện (Q2);
  - BL-13: cài đặt định dạng tiền (Q5).
- [assumption] Màu chính do quản lý chọn được dùng cho `primary` ở cả hai theme. Hệ thống không tự đổi sắc độ màu theo theme; M8 chỉ cảnh báo khi độ tương phản thấp.
