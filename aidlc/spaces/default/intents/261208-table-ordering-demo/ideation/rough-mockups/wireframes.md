# Wireframes (low-fi) — Demo đặt món tại bàn

Đầu vào: `intent-statement.md`, `scope-document.md`, `intent-backlog.md`, `rough-mockups-questions.md` (Q1–Q12, đã xác nhận tóm tắt), mockup tham khảo trong `docs/design/` (chỉ lấy cảm hứng, Q2).

Quy ước:
- Khung vẽ bằng ASCII, chỉ thể hiện bố cục và thứ tự thông tin. Không thể hiện màu, font hay kích thước thật.
- Nhãn trên giao diện viết bằng tiếng Anh vì giao diện chỉ có tiếng Anh. Phần giải thích viết bằng tiếng Việt.
- `[ ... ]` là nút, `( )` là lựa chọn, `[____]` là ô nhập, `<logo>` là logo lấy từ cài đặt quán.
- Mỗi màn có:
  - một dòng **A11y**: cấp tiêu đề, các vùng chính, điểm vào bằng bàn phím;
  - một bảng **Trạng thái** gồm loading, empty, error, success và partial.
- Mức ưu tiên ghi theo `intent-backlog.md`. Phần đánh dấu *(Could)* chỉ làm khi còn thời gian.

---

## 1. Cấu trúc thông tin (IA)

```
Shop instance (1 quán / 1 bản cài, Q7)
|
+-- Customer (điện thoại hoặc tablet, vào bằng QR có thời hạn)
|   +-- C1 Menu (màn chính)
|   |   +-- C2 Dish detail (sheet)
|   |   +-- C3 Cart (sheet trên điện thoại / panel trên màn rộng)
|   |   +-- C4 History (sheet trên điện thoại / cột phải trên màn rộng)
|   |   +-- C5 AI assistant (sheet trượt lên)            [IB-15 Should]
|   +-- C6 Session closed / QR expired (màn chặn)
|
+-- Staff (đăng nhập, một vai trò mỗi tài khoản)
|   +-- S1 Login
|   +-- Manager (máy tính)
|   |   +-- M1 Tables & sessions (lưới bàn)  -> M2 QR fullscreen
|   |   |                                     -> M3 Checkout
|   |   +-- M4 Menu (món, nhóm món)          -> M5 Dish form
|   |   +-- M6 Ingredients                                [IB-14 Should]
|   |   +-- M7 Tables setup (tạo / sửa bàn)
|   |   +-- M8 Shop settings (tên, logo, liên hệ)
|   +-- Waiter (điện thoại)
|   |   +-- W1 Tables (danh sách bàn/phiên) -> C1 ở chế độ đặt hộ
|   |   +-- W2 Quick order                                 [Could]
|   +-- Kitchen (màn hình lớn xoay ngang)
|       +-- K1 Order board (kanban)
|
+-- Super admin (máy tính)
    +-- A1 Staff accounts (thêm tài khoản, đổi vai trò)
```

Điều hướng chung cho nhân viên: thanh trên cùng có `<logo>` + tên quán + tên vai trò + `[Log out]`. Quản lý có thêm menu bên trái gồm Tables, Menu, Ingredients, Tables setup, Settings. Phục vụ và bếp chỉ có một màn chính.

---

## 2. Khách hàng

### C1 — Menu, điện thoại (1 cột)

Màn chính khi khách quét QR. Danh sách món là trung tâm. Món đã đặt nằm trong nút History trên thanh trên cùng (Q7).

```
+------------------------------------------+
| <logo> Shop name        [History (3)]    |
| Table 1 - Session A      QR valid 14:32  |
+------------------------------------------+
| [Search dishes______________]            |
| (All) (Best Pick) (Most Ordered)         |
| (Mains) (Noodle Soups) (Starters) (Drinks)|
+------------------------------------------+
| Suggested for you                        |
| [img] Pho Bo   [img] Bun Cha  [img] ... >|
+------------------------------------------+
| +------+ Pho Bo              -15%        |
| | img  | Beef noodle soup                |
| |      | 85,000 VND  ~100,000~           |
| +------+ 450 kcal  Best Pick    [ + ]    |
|------------------------------------------|
| +------+ Bun Cha                         |
| | img  | Grilled pork, vermicelli        |
| |      | 75,000 VND                      |
| +------+ Sold out              [  -  ]   |
|------------------------------------------|
|  ... more dishes ...                     |
+------------------------------------------+
| [AI]                                     |
| [ View cart (2 items) - 160,000 VND  > ] |
+------------------------------------------+
```

- Nút `[AI]` nổi ở góc dưới, mở C5. Chỉ hiện khi IB-15 bật.
- Dòng "Suggested for you" hiện món Best Pick, Most Ordered (IB-13). Khi không có dữ liệu thì ẩn cả dòng.
- `[ + ]` thêm 1 phần vào giỏ. Bấm vào thẻ thì mở C2 để chọn số lượng và ghi chú.
- Thanh giỏ dưới cùng chỉ hiện khi giỏ có món.
- Giá gốc gạch ngang, phần trăm giảm, kcal và nhãn Best Pick thuộc IB-13 (Should). Khi chưa làm IB-13, thẻ chỉ có ảnh, tên, mô tả và giá.

**A11y:** h1 = tên quán (ẩn trực quan, đọc bởi trình đọc màn hình), h2 = "Menu", h3 = tên từng món; landmarks: header (tên quán, phiên, History), nav (nhóm món), main (danh sách), footer (thanh giỏ); điểm vào bàn phím đầu tiên: ô Search; mỗi nút `[ + ]` có nhãn "Add <tên món>".

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám thay cho 4 thẻ món; header đã có tên quán |
| Empty | "No dishes available right now. Please ask staff." |
| Error | "Could not load the menu." + `[Try again]`; giỏ đã chọn được giữ lại |
| Success | Như khung trên |
| Partial | Món hết hàng: mờ, nhãn "Sold out", nút thêm bị tắt; mất kết nối realtime: dải "Reconnecting..." dưới header, vẫn xem và chọn món được |

### C1w — Menu, màn rộng (2 cột)

Dùng khi khách mở trên tablet hoặc máy tính. Bố cục tham khảo mockup trong `docs/design/` (Q7, Q11).

```
+--------------------------------------------------------------------------------+
| <logo> Shop name      Table 1 - Session A   QR valid 14:32   [Search____] [AI] |
+---------------------------------------------------+----------------------------+
| (All)(Best Pick)(Most Ordered)(Mains)(Noodle)(...)|  YOUR ORDER (cart)         |
| Suggested: [Pho Bo] [Bun Cha] [Goi Cuon]          |  Pho Bo        x2  170,000 |
+---------------------------------------------------+  Tra Da        x1   10,000 |
|  <  +----------+ +----------+                  >  |  [ - ] [ + ] Note...       |
|     | img      | | img      |                     |  Total            180,000  |
|     | Pho Bo   | | Bun Cha  |                     |  [ Send order to kitchen ] |
|     | 85,000   | | 75,000   |                     |  Often ordered together:   |
|     |    [ + ] | |    [ + ] |                     |  [Tra Da +] [Goi Cuon +]   |
|     +----------+ +----------+                     +----------------------------+
|     +----------+ +----------+                     |  HISTORY                   |
|     | ...      | | ...      |                     |  Cooking  Pho Bo x2  12:05 |
|     +----------+ +----------+                     |  New      Tra Da x1  12:10 |
|                                                   |  -- Served --              |
|          Page  ( 1 ) 2  3                         |  Served   Goi Cuon x1      |
+---------------------------------------------------+----------------------------+
```

- Cột trái là carousel món. Vuốt hoặc bấm `<` `>` để chuyển trang, và có số trang ở dưới.
- Cột phải, phần trên: giỏ đang chọn. Phần này chỉ hiện khi giỏ có món; khi giỏ rỗng, History chiếm cả cột.
- Dưới giỏ là "Often ordered together", gợi ý món thường đặt cùng.
- Cột phải, phần dưới: History.

**A11y:** h1 = tên quán, h2 = "Menu", "Your order", "History"; landmarks: header, nav (nhóm món), main (carousel), complementary (giỏ + History); điểm vào bàn phím: ô Search, sau đó Tab tới nhóm món rồi carousel; nút `<` `>` và số trang dùng được bằng bàn phím, không chỉ vuốt.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám cho trang carousel; cột phải "Loading your orders..." |
| Empty | Carousel: như C1 Empty; History rỗng: "No orders yet." |
| Error | Như C1; lỗi gửi đơn hiện ngay trong giỏ, giỏ giữ nguyên |
| Success | Như khung trên |
| Partial | Như C1 |

### C2 — Chi tiết món (sheet)

```
+------------------------------------------+
| [x]                                      |
| +--------------------------------------+ |
| |               image                  | |
| +--------------------------------------+ |
| Pho Bo                     -15%          |
| 85,000 VND   ~100,000~     450 kcal      |
| Beef noodle soup with herbs...           |
| Ingredients: beef, rice noodle, onion... |
| Note: [ less spicy, no onion______ ]     |
| Quantity:   [ - ]  2  [ + ]              |
| [ Add to cart - 170,000 VND ]            |
+------------------------------------------+
```

- Dòng Ingredients chỉ hiện khi đã có IB-14.

**A11y:** h2 = tên món; vùng: dialog có nhãn là tên món; điểm vào bàn phím: nút đóng `[x]`, focus bị giữ trong sheet, Esc để đóng và trả focus về thẻ món.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Ảnh dạng khung xám |
| Empty | Không áp dụng (luôn mở từ một món có thật) |
| Error | Món vừa bị ẩn hoặc hết: "This dish is no longer available." nút thêm tắt |
| Success | Như khung trên |
| Partial | Không có ảnh: ô màu trung tính với chữ cái đầu tên món |

### C3 — Giỏ hàng (sheet trên điện thoại)

```
+------------------------------------------+
| Your order - Table 1 / Session A    [x]  |
|------------------------------------------|
| Pho Bo           [ - ] 2 [ + ]  170,000  |
|   Note: less spicy                       |
| Tra Da           [ - ] 1 [ + ]   10,000  |
|------------------------------------------|
| Often ordered together:                  |
| [Goi Cuon +]  [Che +]                    |
|------------------------------------------|
| Total                          180,000   |
| [ Send order to kitchen ]                |
+------------------------------------------+
```

- Bấm "Send" thì hiện hộp xác nhận ngắn "Send 3 items to the kitchen?" với `[Cancel]` `[Send]`.
- Gửi xong: giỏ được xóa, hiện thông báo "Order sent", số trên nút History tăng lên.

**A11y:** h2 = "Your order"; vùng: dialog; điểm vào bàn phím: món đầu tiên trong giỏ; tổng tiền được đọc lại khi số lượng thay đổi (vùng thông báo lịch sự).

| Trạng thái | Hiển thị |
|---|---|
| Loading | Nút Send hiện "Sending..." và bị tắt để tránh gửi hai lần |
| Empty | "Your cart is empty." + `[Browse menu]` |
| Error | "Order not sent. Please try again." giỏ giữ nguyên; nếu phiên đã đóng thì chuyển sang C6 |
| Success | "Order sent" và giỏ rỗng |
| Partial | Một món vừa hết hàng: món đó được đánh dấu và cần bỏ khỏi giỏ trước khi gửi |

### C4 — History (sheet trên điện thoại)

```
+------------------------------------------+
| Your orders - Session A            [x]   |
|------------------------------------------|
| IN PROGRESS (oldest first)               |
| 12:05  Pho Bo x2            Cooking      |
| 12:10  Tra Da x1            New          |
| 12:12  Goi Cuon x1          Ready        |
|------------------------------------------|
| SERVED                                   |
| 11:50  Bun Cha x1           Served       |
|------------------------------------------|
| Ordered total                  255,000   |
+------------------------------------------+
```

- Món đang làm xếp từ cũ đến mới, từ trên xuống. Món đã phục vụ nằm ở cuối (Q7).
- Trạng thái cập nhật trực tiếp, không cần tải lại trang.

**A11y:** h2 = "Your orders", h3 = "In progress", "Served"; vùng: dialog; điểm vào bàn phím: nút đóng; thay đổi trạng thái được đọc qua vùng thông báo lịch sự, trạng thái có chữ chứ không chỉ dùng màu.

| Trạng thái | Hiển thị |
|---|---|
| Loading | 3 dòng khung xám |
| Empty | "No orders yet." |
| Error | "Could not load your orders." + `[Try again]` |
| Success | Như khung trên |
| Partial | Mất realtime: "Reconnecting... statuses may be out of date"; kết nối lại thì tự đồng bộ, không trùng dòng |

### C5 — Trợ lý AI (sheet trượt lên) — IB-15 Should

```
+------------------------------------------+
| AI assistant                       [x]   |
|------------------------------------------|
|  (AI) Hi! Tell me what you feel like.    |
|                  (You) Something light,  |
|                  not spicy, for 2 people |
|  (AI) I suggest:                         |
|  +------------------------------------+  |
|  | Goi Cuon x2        60,000          |  |
|  | Fresh, not spicy                   |  |
|  | [ Confirm & add ]   [ Skip ]       |  |
|  +------------------------------------+  |
|  +------------------------------------+  |
|  | Canh Chua x1       90,000          |  |
|  | [ Confirm & add ]   [ Skip ]       |  |
|  +------------------------------------+  |
|------------------------------------------|
| [Type your question_______] [mic] [Send] |
+------------------------------------------+
```

- AI không tự thêm món vào giỏ. Khách bấm `Confirm & add` cho từng gợi ý.
- Nút `[mic]` dùng tính năng chuyển giọng nói thành chữ của trình duyệt; phần này ở mức Could (Q10). Trình duyệt không hỗ trợ thì nút bị tắt, kèm tooltip "Voice input is not supported on this device/browser".

**A11y:** h2 = "AI assistant"; vùng: dialog chứa khu hội thoại dạng log; điểm vào bàn phím: ô nhập câu hỏi; tin nhắn mới được đọc qua vùng thông báo lịch sự; nút mic có nhãn và trạng thái bật/tắt.

| Trạng thái | Hiển thị |
|---|---|
| Loading | "Thinking..." dạng tin nhắn của AI; nút Send bị tắt |
| Empty | Lời chào và 3 câu hỏi gợi ý bấm được |
| Error | "The assistant is unavailable right now. You can still order from the menu." Menu không bị ảnh hưởng |
| Success | Như khung trên |
| Partial | Gợi ý món đã hết hàng: thẻ gợi ý mờ, nút Confirm bị tắt, ghi "Sold out" |

### C6 — Phiên đã đóng / QR hết hạn (màn chặn)

```
+------------------------------------------+
| <logo> Shop name                         |
|                                          |
|        Session closed                    |
|   This table session has ended or the    |
|   QR code has expired.                   |
|   Please ask staff for help.             |
|                                          |
|   Shop phone: 0900 000 000               |
+------------------------------------------+
```

- Hiện ngay khi phiên bị checkout hoặc QR hết hạn, kể cả khi khách đang mở trang (đẩy qua realtime) và khi khách gửi đơn sau đó.

**A11y:** h1 = "Session closed"; landmarks: main; điểm vào bàn phím: tiêu đề nhận focus khi màn hiện.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Không áp dụng |
| Empty | Không áp dụng |
| Error | QR không hợp lệ: "This QR code is not valid." |
| Success | Như khung trên |
| Partial | Không có số điện thoại trong cài đặt: ẩn dòng liên hệ |

---

## 3. Nhân viên

### S1 — Đăng nhập

```
+------------------------------------------+
|              <logo> Shop name            |
|  Staff sign in                           |
|  Username [________________]             |
|  Password [________________]             |
|  [ Sign in ]                             |
+------------------------------------------+
```

- Đăng nhập xong thì vào màn chính của vai trò: Manager vào M1, Waiter vào W1, Kitchen vào K1, Super admin vào A1.

**A11y:** h1 = "Staff sign in"; landmarks: main; điểm vào bàn phím: ô Username; lỗi gắn với ô nhập tương ứng.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Nút "Signing in..." bị tắt |
| Empty | Form trống |
| Error | "Wrong username or password." (không nói rõ sai ô nào) |
| Success | Chuyển tới màn chính của vai trò |
| Partial | Tài khoản bị khóa hoặc không có vai trò: "Your account has no access. Contact the admin." |

### M1 — Bàn và phiên (quản lý, máy tính)

```
+--------------------------------------------------------------------------+
| <logo> Shop name                          Manager: Lan        [Log out]  |
+-------------+------------------------------------------------------------+
| Tables   *  | Tables & sessions              Filter: (All)(Open)(Free)   |
| Menu        |------------------------------------------------------------|
| Ingredients | +-------------+ +-------------+ +-------------+            |
| Tables setup| | Table 1     | | Table 2     | | Table 3     |            |
| Settings    | | A: 2 orders | | Free        | | A: 1 order  |            |
|             | |    255,000  | |             | |    90,000   |            |
|             | | B: 0 orders | |             | |             |            |
|             | | [+ Session] | | [+ Session] | | [+ Session] |            |
|             | +-------------+ +-------------+ +-------------+            |
|             |------------------------------------------------------------|
|             | Table 1 - Session A   (opened 11:40, QR valid to 14:32)    |
|             | Orders: Pho Bo x2 Cooking | Tra Da x1 New | ...            |
|             | [Show QR] [Order for guest] [Checkout] [Close session]     |
+-------------+------------------------------------------------------------+
```

- Một bàn có thể có nhiều phiên (A, B, ...). Không giới hạn số phiên.
- `[+ Session]` mở phiên mới rồi chuyển ngay sang M2 (Q5).
- Bấm vào một phiên thì phần chi tiết bên dưới hiện các đơn và các thao tác.

**A11y:** h1 = "Tables & sessions", h2 = tên bàn, h3 = tên phiên; landmarks: header, nav (menu trái), main; điểm vào bàn phím: bộ lọc, sau đó lưới bàn (mỗi thẻ bàn là một nhóm có nhãn).

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám cho lưới bàn |
| Empty | "No tables yet." + `[Set up tables]` (tới M7) |
| Error | "Could not load tables." + `[Try again]` |
| Success | Như khung trên |
| Partial | Mất realtime: dải "Live updates paused, reconnecting..." |

### M2 — QR toàn màn hình

```
+--------------------------------------------------------------------------+
|                         Table 1 - Session A                              |
|                     +---------------------------+                        |
|                     |                           |                        |
|                     |         QR CODE           |                        |
|                     |                           |                        |
|                     +---------------------------+                        |
|              Scan to view the menu and order                             |
|              Valid until 14:32  (expires in 2:45:10)                     |
|          [ Regenerate QR ]                     [ Done ]                  |
+--------------------------------------------------------------------------+
```

- Thời hạn QR sẽ chốt ở Requirements Analysis.
- `[Regenerate QR]` tạo mã mới và làm mã cũ hết hiệu lực. Ai đã vào bằng mã cũ sẽ ra sao cũng chốt ở Requirements Analysis.

**A11y:** h1 = "Table 1 - Session A"; landmarks: main; điểm vào bàn phím: `[Done]`; ảnh QR có nhãn "QR code for Table 1 Session A".

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung QR trống với "Generating..." |
| Empty | Không áp dụng |
| Error | "Could not create the QR code." + `[Try again]` |
| Success | Như khung trên |
| Partial | QR đã hết hạn khi đang mở: QR mờ, "Expired" + `[Regenerate QR]` |

### M3 — Checkout (hộp thoại)

Bước 1, tổng tiền:

```
+--------------------------------------------------+
| Checkout - Table 1 / Session A                   |
|--------------------------------------------------|
| Pho Bo x2           Served           170,000     |
| Bun Cha x1          Served            75,000     |
| Tra Da x1           Cooking           10,000     |
| Goi Cuon x1         New               30,000     |
|--------------------------------------------------|
| Total                                285,000     |
| Payment: Cash at counter                         |
| ! 2 items are not served yet                     |
| [ Cancel ]              [ Resolve items > ]      |
+--------------------------------------------------+
```

Bước 2, chỉ hiện khi còn món chưa phục vụ (Q7):

```
+--------------------------------------------------+
| Items not served yet                             |
|--------------------------------------------------|
| Tra Da x1      ( ) Take away ( ) Cancel ( ) Wait |
| Goi Cuon x1    ( ) Take away ( ) Cancel ( ) Wait |
|--------------------------------------------------|
| New total (cancelled items removed)  275,000     |
| [ Back ]                [ Confirm checkout ]     |
+--------------------------------------------------+
```

- Món "Take away" vẫn tính tiền; trên màn bếp, đơn đó gắn nhãn "Take away".
- Món "Cancel" bị bỏ khỏi tổng tiền và khỏi màn bếp.
- Nếu có ít nhất một món chọn "Wait", nút đổi thành `[Keep session open]`: lượt checkout này bị hủy và phiên vẫn mở (giả định, xem cuối file).
- Không còn món chưa phục vụ thì bỏ qua bước 2; `[Resolve items >]` trở thành `[Confirm checkout]`.
- Checkout xong: phiên đóng, khách thấy C6, và mọi lượt gửi đơn sau đó đều bị từ chối.

**A11y:** h2 = "Checkout - Table 1 / Session A"; vùng: dialog; điểm vào bàn phím: món chưa phục vụ đầu tiên (bước 2) hoặc nút chính (bước 1); mỗi nhóm lựa chọn có nhãn là tên món; cảnh báo "!" có chữ, không chỉ dùng màu.

| Trạng thái | Hiển thị |
|---|---|
| Loading | "Calculating total..." |
| Empty | Phiên chưa có đơn: tổng 0, chỉ có `[Close session]` |
| Error | "Checkout failed. Nothing was changed." + `[Try again]` |
| Success | "Session A closed. Total 285,000 VND (cash)." |
| Partial | Có món đổi trạng thái trong lúc mở hộp thoại: danh sách tự cập nhật, bước 2 chỉ còn món chưa phục vụ |

### M4 — Danh sách món (quản lý) và M5 — Form món

```
+-------------+------------------------------------------------------------+
| ...         | Menu           [Categories]  [ + New dish ]  [Search___]   |
|             |------------------------------------------------------------|
|             | Img | Name     | Category | Price   | Disc | On sale | ... |
|             | [ ] | Pho Bo   | Noodle   | 100,000 | 15%  |  (on)   | [Edit]|
|             | [ ] | Bun Cha  | Mains    |  75,000 |  -   |  (off)  | [Edit]|
+-------------+------------------------------------------------------------+
```

```
+--------------------------------------------------------------+
| New dish                                                     |
| Name [ Pho Bo______________ ]  [ Fill with AI ] (Could)      |
| Category [ Noodle Soups v ]    Price [ 100,000 ]             |
| Discount % [ 15 ]  kcal [ 450 ]  [x] Best Pick               |
| Description [_____________________________________]          |
| Image [ Upload ]  (stored locally)                           |
| Ingredients [ beef x ] [ rice noodle x ] [ + add ]           |
| [x] On sale                                                  |
| [ Cancel ]                                  [ Save ]         |
+--------------------------------------------------------------+
```

- Discount, kcal và Best Pick thuộc IB-13 (Should). Ingredients thuộc IB-14 (Should). `Fill with AI` thuộc IB-16 (Could): AI điền phần còn lại, quản lý xem lại rồi mới lưu.

**A11y:** h1 = "Menu" / h2 = "New dish"; landmarks: header, nav, main; điểm vào bàn phím: `[+ New dish]` (M4), ô Name (M5); bảng có tiêu đề cột; lỗi gắn với từng ô.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám cho bảng; nút Save "Saving..." |
| Empty | "No dishes yet." + `[+ New dish]` |
| Error | Lỗi kiểm tra từng ô (tên trống, giá âm); lỗi tải ảnh: "Image upload failed", các ô khác giữ nguyên |
| Success | "Dish saved", quay lại danh sách |
| Partial | AI điền thiếu: các ô AI điền được đánh dấu "AI suggested" để quản lý kiểm tra |

### M6 — Nguyên liệu (IB-14 Should)

```
+-------------+------------------------------------------------------------+
| ...         | Ingredients              [ + New ingredient ] [Search___]  |
|             |------------------------------------------------------------|
|             | Name         | Unit | Used in dishes        |              |
|             | Beef         | g    | Pho Bo, Bun Bo        | [Edit][Del]  |
|             | Rice noodle  | g    | Pho Bo                | [Edit][Del]  |
+-------------+------------------------------------------------------------+
```

- Không có tồn kho và cảnh báo thiếu; các phần này nằm trong BL-02.

**A11y:** h1 = "Ingredients"; landmarks: header, nav, main; điểm vào bàn phím: `[+ New ingredient]`; bảng có tiêu đề cột.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám cho bảng |
| Empty | "No ingredients yet." |
| Error | Xóa nguyên liệu đang dùng: "Used in 2 dishes. Remove it from them first." |
| Success | Như khung trên |
| Partial | Không áp dụng |

### M7 — Thiết lập bàn

```
+-------------+------------------------------------------------------------+
| ...         | Tables setup                          [ + New table ]      |
|             | Name      | Seats | Area    |                              |
|             | Table 1   | 4     | Floor 1 | [Edit] [Delete]              |
+-------------+------------------------------------------------------------+
```

**A11y:** h1 = "Tables setup"; landmarks: header, nav, main; điểm vào bàn phím: `[+ New table]`.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám |
| Empty | "No tables yet." + `[+ New table]` |
| Error | Xóa bàn đang có phiên mở: "Close all sessions on this table first." |
| Success | Như khung trên |
| Partial | Không áp dụng |

### M8 — Cài đặt quán

```
+-------------+------------------------------------------------------------+
| ...         | Shop settings                                              |
|             | Shop name [ ______________ ]                               |
|             | Logo      [ Upload ]  [preview]                            |
|             | Phone     [ ______ ]   Address [ ____________________ ]    |
|             | Primary color [ #______ ]  (preview chip)                  |
|             | [ Save ]                                                   |
+-------------+------------------------------------------------------------+
```

- Ô "Primary color" là điểm mở rộng nhỏ, đi theo quyết định lấy màu chính từ cài đặt quán (Q2). Các cấu hình nâng cao nằm trong BL-01.

**A11y:** h1 = "Shop settings"; landmarks: header, nav, main; điểm vào bàn phím: ô Shop name; màu đã chọn được kiểm tra độ tương phản và cảnh báo nếu chữ trên nền màu khó đọc.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Form bị tắt, "Loading settings..." |
| Empty | Lần đầu: tên quán mặc định "My Restaurant", không có logo |
| Error | Logo sai định dạng hoặc quá lớn: báo ngay dưới ô Upload |
| Success | "Settings saved"; tên và logo mới hiện ở mọi màn |
| Partial | Không có logo: hiện chữ cái đầu của tên quán |

### W1 — Phục vụ: bàn/phiên và đặt hộ (điện thoại)

```
+------------------------------------------+
| <logo> Shop name    Waiter: Minh [Out]   |
|------------------------------------------|
| Open sessions                            |
| Table 1 - A    2 orders    [Order >]     |
| Table 1 - B    0 orders    [Order >]     |
| Table 3 - A    1 order     [Order >]     |
|------------------------------------------|
| Ready to serve                           |
| Table 1 - A  Goi Cuon x1  [Mark served]  |
+------------------------------------------+
```

- `[Order >]` mở C1 ở chế độ đặt hộ (Q6). Dải trên cùng ghi "Ordering for Table 1 - A" kèm `[Change]` để đổi bàn/phiên. Đơn gửi đi được ghi là do nhân viên đặt.
- "Ready to serve" lấy các món bếp đã chuyển sang Ready. `[Mark served]` chuyển món sang Served. Phục vụ hay bếp mới là người chuyển trạng thái này sẽ chốt ở Requirements Analysis.
- W2, màn đặt nhanh riêng *(Could)*: danh sách món dạng dòng có ô tìm, chọn món, chọn bàn/phiên nếu chưa chọn, rồi bấm `[Place order]` (Q6, Q12).

**A11y:** h1 = "Open sessions", h2 = "Ready to serve"; landmarks: header, main; điểm vào bàn phím: phiên đầu tiên; mỗi nút có nhãn kèm tên bàn/phiên.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám |
| Empty | "No open sessions." |
| Error | "Could not load sessions." + `[Try again]` |
| Success | Như khung trên |
| Partial | Mất realtime: "Reconnecting..." |

### K1 — Bếp: bảng đơn (kanban, màn lớn xoay ngang)

```
+----------------------------------------------------------------------------------+
| <logo> Kitchen                           12:15        Live (o)        [Log out]  |
+--------------------+--------------------+--------------------+-------------------+
| NEW (2)            | COOKING (1)        | READY (1)          | SERVED (today)    |
|--------------------|--------------------|--------------------|-------------------|
| +----------------+ | +----------------+ | +----------------+ | Table 2-A 11:50   |
| | Table 1-A 12:10| | | Table 1-A 12:05| | | Table 3-A 12:00| | Table 1-B 11:45   |
| | Tra Da x1      | | | Pho Bo x2      | | | Goi Cuon x1    | |                   |
| | by guest       | | |  note: less    | | | TAKE AWAY      | |                   |
| | 2 min ago      | | |  spicy         | | | 15 min ago     | |                   |
| | [Start >]      | | | [Ready >]      | | | [Served >]     | |                   |
| +----------------+ | +----------------+ | +----------------+ |                   |
| | Table 1-B 12:12| |                    |                    |                   |
| | ... by waiter  | |                    |                    |                   |
+--------------------+--------------------+--------------------+-------------------+
```

- Mỗi thẻ là một đơn của một bàn/phiên (Q4). Thẻ ghi rõ ai đặt (khách hay phục vụ), có ghi chú món và nhãn TAKE AWAY nếu có.
- Nút trên thẻ chuyển đơn sang cột kế tiếp. Có thể lùi lại một bước để sửa thao tác nhầm; chi tiết chốt ở Requirements Analysis.
- Đơn của phiên đã checkout mà món bị "Cancel" thì biến khỏi bảng; món "Take away" giữ lại kèm nhãn.
- Chữ to, đọc được từ xa. Thẻ mới vào có viền nổi bật trong vài giây.

**A11y:** h1 = "Kitchen", h2 = tên từng cột (kèm số đơn), h3 = "Table 1-A 12:10"; landmarks: header, main (4 vùng có nhãn theo cột); điểm vào bàn phím: thẻ đầu tiên của cột New; đơn mới được đọc qua vùng thông báo lịch sự; trạng thái có chữ, không chỉ dùng màu.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám trong 4 cột |
| Empty | "No orders yet." ở cột New |
| Error | Chuyển trạng thái thất bại: thẻ quay về cột cũ + "Update failed, try again" |
| Success | Như khung trên |
| Partial | Mất realtime: đèn "Live" chuyển sang "Reconnecting..."; kết nối lại thì bảng tự đồng bộ, không mất và không trùng đơn |

---

## 4. Super admin

### A1 — Tài khoản nhân viên

```
+--------------------------------------------------------------------------+
| <logo> Shop name                        Super admin          [Log out]   |
|--------------------------------------------------------------------------|
| Staff accounts                                      [ + New account ]    |
| Name       | Username | Role                 | Status   |                |
| Lan        | lan      | [ Manager      v ]   | Active   | [Reset pass]   |
| Minh       | minh     | [ Waiter       v ]   | Active   | [Reset pass]   |
| Hoa        | hoa      | [ Kitchen      v ]   | Active   | [Reset pass]   |
+--------------------------------------------------------------------------+
```

- Mỗi tài khoản có một vai trò. Đổi vai trò bằng ô chọn, có hộp xác nhận "Change Minh's role to Kitchen?".
- `[Reset pass]` và Status (khóa tài khoản) là đề xuất. Có làm hay không chốt ở Requirements Analysis.

**A11y:** h1 = "Staff accounts"; landmarks: header, main; điểm vào bàn phím: `[+ New account]`; ô chọn vai trò có nhãn kèm tên nhân viên.

| Trạng thái | Hiển thị |
|---|---|
| Loading | Khung xám |
| Empty | Chỉ có dữ liệu mẫu; nếu trống: "No staff accounts yet." |
| Error | Username trùng: "This username is taken." |
| Success | "Account created" / "Role updated" |
| Partial | Đổi vai trò của người đang đăng nhập: áp dụng ở lần thao tác kế tiếp của họ (chi tiết chốt ở Requirements Analysis) |

---

## 5. Phần thay đổi so với phạm vi đã duyệt

Các điểm dưới đây đến từ câu trả lời ở bước này. File `intent-backlog.md` đã duyệt nên không sửa trực tiếp; Requirements Analysis sẽ nhận các điểm này.

| Điểm | Nguồn | Đề xuất |
|---|---|---|
| Màn lớn tự đặt món (ngồi tự do kiểu KFC, mang về), không gắn bàn | Q1, Q9 | Gộp vào BL-03, kèm hướng mở rộng: đặt hàng online, đặt chỗ online |
| Thanh toán không tiền mặt | Q7 | Gộp vào BL-06 |
| Checkout xử lý món chưa phục vụ (mang về / đợi / hủy), thanh toán tiền mặt tại quầy | Q7 | Bổ sung vào IB-07 (Must) |
| Gợi ý "món thường đặt cùng" | Q7 | Bổ sung vào IB-13 (Should) |
| Bố cục khách 2 cột cho màn rộng, carousel có phân trang | Q7, Q11 | Thuộc IB-05 (Must); carousel vuốt có thể làm đơn giản trước |
| Nhập giọng nói cho trợ lý AI | Q3, Q10 | Could, bên trong IB-15 |
| Màn đặt nhanh riêng cho phục vụ | Q6, Q12 | Could, sau IB-08 |
| Mỗi bản cài app phục vụ một quán | Q7 | Ghi nhận như một ràng buộc; "nhiều quán trên một hệ thống" vẫn nằm ngoài cả hai danh sách |
| App React Native cho máy tại bàn | Q10 | Không đưa vào backlog; là việc phát triển độc lập về sau |

## Assumptions & Open Questions

- [assumption] Ở M3, chọn "Wait" cho một món chưa phục vụ thì hủy lượt checkout này và phiên vẫn mở; quản lý checkout lại sau (đã nêu trong tóm tắt được xác nhận).
- [assumption] "Món thường đặt cùng" được tính từ lịch sử đơn. Khi chưa có lịch sử thì dùng món Best Pick do quản lý chọn.
- [assumption] Trợ năng: dùng mặc định của shadcn/ui, vùng chạm tối thiểu 44px trên màn khách và phục vụ, các ghi chú A11y ở từng màn; chưa cam kết kiểm tra WCAG AA (Q8 chưa quyết định).
- Câu hỏi để Requirements Analysis chốt:
  - thời hạn QR;
  - khi tạo lại QR thì người đang dùng mã cũ bị xử lý thế nào;
  - ai được chuyển món sang "Served" (bếp hay phục vụ);
  - có cho lùi trạng thái trên màn bếp không;
  - super admin có cần reset mật khẩu và khóa tài khoản không;
  - quy tắc tính "Most Ordered".
