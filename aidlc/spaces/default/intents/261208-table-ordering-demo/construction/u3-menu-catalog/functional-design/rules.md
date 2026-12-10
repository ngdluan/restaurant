# Business Rules — U3 `u3-menu-catalog`

Quy tắc của U3 đánh số từ BR15 để không trùng BR1–BR9 của U1 và BR11–BR14 của U2. Nguồn là `requirements.md` (FR9, FR11.1, FR12, FR4.6), `stories.md` (US1.4, US7.1, US8.1, US3.1) và câu trả lời Q1–Q6 trong `functional-design-questions.md`.

```yaml
rules:
  # ---- BR15: Món (MenuCatalog, màn M4 và M5) ----
  - id: BR15.1
    statement: Kiểm tra từng trường của món, báo lỗi đúng ô và giữ nguyên các ô khác.
    category: validation
    applies_to: Dish
    trigger: POST /admin/dishes; PATCH /admin/dishes/{dishId}
    logic: >-
      IF name sau khi cắt khoảng trắng đầu cuối rỗng hoặc dài hơn 80 ký tự THEN lỗi ở ô tên.
      IF description dài hơn 500 ký tự THEN lỗi ở ô mô tả.
      IF sellingPrice không phải số nguyên từ 0 đến 100.000.000 THEN lỗi ở ô giá bán.
      IF originalPrice có giá trị mà không phải số nguyên từ 0 đến 100.000.000 THEN lỗi ở ô giá gốc.
      IF kcal có giá trị mà không phải số nguyên từ 0 đến 10.000 THEN lỗi ở ô kcal; kcal để trống là hợp lệ và khác 0.
      IF categoryId không trỏ tới nhóm chưa lưu trữ THEN lỗi ở ô nhóm.
      Mọi lỗi của một lần lưu được trả về cùng lúc, mỗi lỗi gắn với tên ô.
    violation: 400 VALIDATION_FAILED với details.fields theo từng ô (mã lỗi dùng chung của U1); không ghi gì
    source: FR9.2, FR11.1, AC1.4.2, AC7.1.4, Q4

  - id: BR15.2
    statement: Tên món không trùng trên toàn menu.
    category: constraint
    applies_to: Dish.nameKey
    trigger: POST /admin/dishes; PATCH /admin/dishes/{dishId} đổi name
    logic: >-
      IF đã có món chưa lưu trữ khác có cùng nameKey THEN từ chối.
      Món đã lưu trữ không tính, nên tên của nó dùng lại được.
      Việc kiểm và ghi nằm trong cùng một giao dịch ghi; chỉ mục duy nhất trên nameKey của món chưa lưu trữ là chốt cuối.
    violation: 409 NAME_TAKEN gắn với ô tên, thông điệp "This dish name is taken."
    source: Q2, FR9.2

  - id: BR15.3
    statement: Giá gốc là tùy chọn, giá bán do người làm nhập, và % giảm do hệ thống tính.
    category: calculation
    applies_to: Dish.originalPrice, Dish.sellingPrice, Dish.discountPct
    trigger: POST hoặc PATCH món
    logic: >-
      IF không nhập originalPrice THEN lưu originalPrice rỗng và discountPct = 0 (bán nguyên giá).
      IF nhập originalPrice THEN đòi originalPrice >= sellingPrice; ngược lại lỗi ở ô giá bán.
      discountPct = làm tròn gần nhất của (originalPrice − sellingPrice) × 100 / originalPrice, nửa làm tròn lên; bằng 0 khi originalPrice bằng 0.
      Không có trần 90%: mức giảm lớn hơn 90% vẫn lưu được (Q6), tối đa 100 khi sellingPrice = 0.
      Máy khách không gửi discountPct; máy chủ bỏ qua và tính lại ở mỗi lần lưu.
      Hệ quả của làm tròn gần nhất (chủ ý): mức giảm thực dưới 0,5% cho discountPct = 0, nên không có nhãn và không gạch giá gốc dù giá bán thấp hơn giá gốc (BR18.2); mức giảm từ 99,5% trở lên cho nhãn "-100%" dù giá bán khác 0.
    violation: 400 VALIDATION_FAILED ở ô giá bán, thông điệp "Selling price cannot be higher than the original price."
    source: FR11.1, AC7.1.1, AC7.1.2, AC7.1.3, Q1, Q5, Q6

  - id: BR15.4
    statement: Ảnh món là file trên đĩa, chỉ JPEG, PNG hoặc WebP và tối đa 5 MB.
    category: validation
    applies_to: Dish.imagePath
    trigger: PUT /admin/dishes/{dishId}/image; DELETE /admin/dishes/{dishId}/image
    logic: >-
      Thân của PUT là chính các byte ảnh (không multipart); Content-Type bị bỏ qua, định dạng chỉ lấy từ byte đầu.
      IF kích thước lớn hơn 5 MB THEN từ chối với lỗi ở ô ảnh, như route logo ở U2 (`readLimited` đọc đến giới hạn rồi cắt, và route đổi lỗi quá lớn thành lỗi ở ô ảnh).
      IF định dạng đọc từ byte đầu của file (không từ phần đuôi hay Content-Type) không phải JPEG, PNG hoặc WebP THEN từ chối.
      Tên file lưu là dish-<32 ký tự hex ngẫu nhiên>.<đuôi theo định dạng thật>; không bao giờ dùng tên người dùng gửi.
      Ảnh mới thay ảnh cũ trong cùng giao dịch ghi; file ảnh cũ xóa sau khi giao dịch xong. DELETE đặt imagePath rỗng và xóa file.
      Món không có ảnh hiện ô màu trung tính kèm chữ cái đầu của tên món.
      Giới hạn thân của route này là 5 MB cộng 64 KB, thêm vào `BODY_LIMITS` cho `PUT /admin/dishes/{dishId}/image`. Trần cứng `HARD_BODY_CAP` của máy chủ hiện là 4 MB nên phải tăng lên ít nhất 5 MB cộng 64 KB (làm tròn 6 MB), nếu không ảnh 6 MB bị Bun cắt trước khi route đọc được (xem "Thay đổi hợp đồng và mã dùng chung" ở `functional-spec.md`).
      Ảnh ở món đã lưu trữ: BR15.6 đặt imagePath rỗng khi lưu trữ, và PUT hoặc DELETE ảnh của món đã lưu trữ trả 404.
    violation: 400 VALIDATION_FAILED ở ô ảnh với lý do ("Image must be JPEG, PNG or WebP." hoặc "Image must be 5 MB or smaller."), kể cả khi thân vượt 5 MB cộng 64 KB nhưng không quá 6 MB (cùng cách với `logoTooLarge` của U2); thân lớn hơn 6 MB bị Bun trả 413 trơn trước ApiLayer nên giao diện M5 phải chặn file lớn hơn 5 MB trước khi gửi; 404 khi món không có hoặc đã lưu trữ; món và ảnh cũ giữ nguyên
    source: FR9.3, AC1.4.1, AC1.4.3

  - id: BR15.5
    statement: Hai cờ Hidden và Sold out độc lập, và quyền đổi khác nhau.
    category: authorization
    applies_to: Dish.hidden, Dish.soldOut
    trigger: PATCH /dishes/{dishId}/availability
    logic: >-
      soldOut do SuperAdmin, Manager và Waiter đổi; hidden chỉ SuperAdmin và Manager đổi.
      IF Waiter gửi hidden THEN từ chối cả yêu cầu, không đổi gì.
      Yêu cầu có thể chứa một cờ hoặc cả hai; cờ không gửi giữ nguyên.
      Đặt cờ về giá trị đang có là hợp lệ và không phát sự kiện.
      Khi có thay đổi, phát sự kiện dish.availability_changed (đã có ở U1) sau commit, kèm cả hai cờ hiện tại.
      Món đã lưu trữ không đổi được cờ.
    violation: 403 FORBIDDEN khi Waiter gửi hidden; 404 NOT_FOUND khi món không có hoặc đã lưu trữ
    source: FR9.4, AC1.4.4, AC3.1.3

  - id: BR15.6
    statement: Xóa món đã từng được đặt thì lưu trữ, để đơn cũ giữ đúng tên và giá.
    category: policy
    applies_to: Dish
    trigger: DELETE /admin/dishes/{dishId}
    logic: >-
      IF everOrdered = true OR món còn nằm trong một dòng giỏ THEN đặt archived = true (lưu trữ), giữ nguyên các cột khác.
      ELSE xóa hẳn bản ghi món.
      Việc đọc everOrdered và dòng giỏ, rồi lưu trữ hoặc xóa, nằm trong cùng một writeTx (khóa FK của cart_line và order_item sẽ chặn xóa hẳn nếu bỏ sót).
      Khi lưu trữ, đặt imagePath rỗng; cả hai trường hợp đều xóa file ảnh của món sau commit và trả kết quả giống nhau cho màn hình ("Dish removed").
      Xóa hay lưu trữ món không phát sự kiện thời gian thực: khách thấy thay đổi ở lần tải menu kế tiếp (chủ ý; chỉ cờ Hidden và Sold out phát sự kiện, BR15.5). Món vẫn nằm trong giỏ bị lưu trữ sẽ bị từ chối ở lần gửi đơn kế tiếp bằng DISH_UNAVAILABLE.
      Món đã lưu trữ không bao giờ quay lại: không có thao tác khôi phục.
      Đơn cũ hiện đúng tên và giá vì đơn đã lưu sẵn tên và giá lúc gửi (FR4.6).
    violation: 404 NOT_FOUND khi món không có hoặc đã lưu trữ
    source: FR9.5, FR4.6, AC1.4.6

  - id: BR15.7
    statement: Gắn nguyên liệu vào món.
    category: validation
    applies_to: Dish.ingredientIds
    trigger: POST hoặc PATCH món có ingredientIds
    logic: >-
      IF danh sách có hơn 30 phần tử, hoặc có id trùng, hoặc có id không trỏ tới nguyên liệu đang có THEN từ chối.
      Thứ tự trong danh sách là thứ tự hiển thị ở C2.
      PATCH không gửi ingredientIds thì giữ nguyên; gửi danh sách rỗng thì gỡ hết.
    violation: 400 VALIDATION_FAILED ở ô nguyên liệu
    source: FR12.2, AC8.1.2

  - id: BR15.8
    statement: Trường embedding của món luôn để trống.
    category: constraint
    applies_to: Dish.embedding
    trigger: Mọi thao tác ghi món
    logic: Không có thao tác nào của U3 ghi embedding; cột có sẵn và rỗng, và đầu vào có trường này bị bỏ qua.
    violation: Không có (bỏ qua đầu vào)
    source: FR12.3, AC8.1.4

  - id: BR15.9
    statement: Quản trị món chỉ dành cho Manager và SuperAdmin, và mọi thao tác ghi được ghi nhật ký.
    category: authorization
    applies_to: Dish, Category, Ingredient
    trigger: Mọi route /admin/dishes, /admin/categories, /admin/ingredients
    logic: >-
      SuperAdmin và Manager được gọi; Waiter, Kitchen và khách bị từ chối (bảng phân quyền đã có ở U1).
      Mỗi thao tác ghi thành công ghi một dòng nhật ký admin.action theo cách của U2 (không ghi giá trị mật khẩu hay nội dung ảnh).
      Mọi route ghi đi qua writeTx để vai trò của người thao tác được đọc lại trong giao dịch (NFR của U2).
    violation: 403 FORBIDDEN "You don't have access"
    source: FR9.1, FR9.2, FR1.8

  # ---- BR16: Nhóm món ----
  - id: BR16.1
    statement: Tên nhóm hợp lệ và không trùng.
    category: validation
    applies_to: Category
    trigger: POST /admin/categories; PATCH /admin/categories/{categoryId} đổi name
    logic: >-
      IF name sau khi cắt khoảng trắng đầu cuối rỗng hoặc dài hơn 60 ký tự THEN lỗi ở ô tên.
      IF đã có nhóm chưa lưu trữ khác có cùng nameKey THEN từ chối.
    violation: 400 VALIDATION_FAILED hoặc 409 NAME_TAKEN, thông điệp "This category name is taken."
    source: FR9.1, Q2

  - id: BR16.2
    statement: Nhóm mới nằm cuối danh sách.
    category: policy
    applies_to: Category.sortOrder
    trigger: POST /admin/categories
    logic: sortOrder của nhóm mới = lớn nhất hiện có (tính cả nhóm đã lưu trữ) cộng 1; danh sách rỗng thì bắt đầu từ 1.
    violation: Không có
    source: FR9.1, Q3

  - id: BR16.3
    statement: Quản lý đổi thứ tự hiển thị của nhóm bằng nút lên hoặc xuống.
    category: policy
    applies_to: Category.sortOrder
    trigger: PATCH /admin/categories/{categoryId} có move = up hoặc down
    logic: >-
      Trong một giao dịch ghi, sắp các nhóm chưa lưu trữ theo (sortOrder, categoryId) rồi đổi chỗ nhóm với nhóm liền kề theo hướng đó và đánh lại sortOrder 1, 2, 3... cho cả danh sách, nên hai nhóm trùng sortOrder cũng đổi chỗ được.
      IF nhóm đã ở đầu (up) hoặc cuối (down) THEN không làm gì và vẫn trả 200 với danh sách hiện tại.
      Thứ tự này là thứ tự các tab nhóm ở C1 và thứ tự nhóm ở M4 (nhóm bán chính đặt lên đầu).
    violation: 404 NOT_FOUND khi nhóm không có hoặc đã lưu trữ
    source: FR9.1, Q3

  - id: BR16.4
    statement: Xóa nhóm theo số món chưa lưu trữ còn trong nhóm.
    category: constraint
    applies_to: Category
    trigger: DELETE /admin/categories/{categoryId}
    logic: >-
      Đếm số món chưa lưu trữ của nhóm (cả món Hidden và Sold out đều tính).
      IF số đó lớn hơn 0 THEN từ chối và báo số món.
      ELSE đặt archived = true cho nhóm; nhóm chỉ còn món đã lưu trữ cũng xóa được, vì đơn cũ đã lưu sẵn tên và giá (FR4.6).
      Nhóm đã lưu trữ không hiện ở đâu và tên của nó dùng lại được.
    violation: 409 CONFLICT_IN_USE, details.count = số món, thông điệp "N dishes" (số ít "1 dish")
    source: FR9.1, AC1.4.5

  # ---- BR17: Nguyên liệu (màn M6) ----
  - id: BR17.1
    statement: Nguyên liệu có tên không trùng.
    category: validation
    applies_to: Ingredient
    trigger: POST /admin/ingredients; PATCH /admin/ingredients/{ingredientId}
    logic: >-
      IF name sau khi cắt khoảng trắng đầu cuối rỗng hoặc dài hơn 60 ký tự THEN lỗi ở ô tên.
      IF unit dài hơn 20 ký tự THEN lỗi ở ô đơn vị; unit để trống là hợp lệ.
      IF đã có nguyên liệu khác có cùng nameKey THEN từ chối.
    violation: 400 VALIDATION_FAILED hoặc 409 NAME_TAKEN, thông điệp "This ingredient name is taken."
    source: FR12.1, AC8.1.1

  - id: BR17.2
    statement: Không xóa nguyên liệu đang gắn với món.
    category: constraint
    applies_to: Ingredient
    trigger: DELETE /admin/ingredients/{ingredientId}
    logic: >-
      Đếm số món chưa lưu trữ có ingredientId trong ingredientIds.
      IF số đó lớn hơn 0 THEN từ chối và báo số món.
      ELSE xóa nguyên liệu và gỡ id đó khỏi ingredientIds của các món đã lưu trữ trong cùng giao dịch, để không còn tham chiếu treo.
    violation: 409 CONFLICT_IN_USE, details.count = số món, thông điệp "Used in N dishes" (số ít "Used in 1 dish")
    source: FR12.1, AC8.1.3

  # ---- BR18: Hiển thị cho khách (C1 và C2) ----
  - id: BR18.1
    statement: Menu khách chỉ gồm món và nhóm đang bán, kèm đủ trường để vẽ thẻ món.
    category: policy
    applies_to: GET /menu
    trigger: Khách mở C1 hoặc C2
    logic: >-
      Món hiện ra khi hidden = false, archived = false và nhóm của nó chưa lưu trữ; món Sold out vẫn có mặt.
      Nhóm không còn món nào hiện ra thì không có tab ở C1.
      Nhóm theo sortOrder, món trong nhóm theo tên.
      Mỗi món mang thêm originalPrice, discountPct, kcal, bestPick và ingredients (tên nguyên liệu theo thứ tự gắn); các trường rỗng thì để null hoặc mảng rỗng.
    violation: Không có (chỉ đọc)
    source: FR4.1, FR9.4, AC1.4.4, AC3.1.1

  - id: BR18.2
    statement: Thẻ món hiển thị nhãn giảm giá, kcal, Best Pick và Sold out đúng điều kiện.
    category: policy
    applies_to: Thẻ món C1 và chi tiết C2
    trigger: Vẽ thẻ món
    logic: >-
      IF discountPct >= 1 THEN hiện nhãn "-N%" (N = discountPct), giá gốc gạch ngang và giá bán; ELSE chỉ hiện giá bán.
      IF kcal không rỗng THEN hiện "N kcal", kể cả "0 kcal"; kcal rỗng thì không hiện gì.
      IF bestPick = true THEN hiện nhãn Best Pick.
      IF soldOut = true THEN thẻ mờ, nhãn "Sold out" bằng chữ (không chỉ bằng màu), nút thêm bị tắt.
      Ở C2, IF ingredients không rỗng THEN hiện dòng "Ingredients: A, B"; rỗng thì ẩn cả dòng.
    violation: Không có (chỉ hiển thị)
    source: FR11.1, FR12.2, AC3.1.3, AC7.1.1, AC7.1.3, AC7.1.4, AC7.1.5, AC8.1.2
```

## Bảng tóm tắt

| Nhóm | Rule | Nội dung ngắn |
|---|---|---|
| Món | BR15.1–BR15.9 | Kiểm trường, tên không trùng, giá và % giảm, ảnh, Hidden/Sold out, xóa hay lưu trữ, nguyên liệu, embedding, quyền quản trị |
| Nhóm món | BR16.1–BR16.4 | Tên không trùng, nhóm mới nằm cuối, đổi thứ tự lên xuống, xóa theo số món |
| Nguyên liệu | BR17.1–BR17.2 | Tên không trùng, không xóa khi còn món dùng |
| Hiển thị khách | BR18.1–BR18.2 | Menu đang bán, nhãn trên thẻ món và dòng nguyên liệu |

Các quyết định của người làm áp vào quy tắc: giá bán nhập tay và % giảm tự tính (BR15.3, Q1, Q5), tên nhóm và tên món unique (BR15.2, BR16.1, Q2), sắp xếp nhóm (BR16.3, Q3), trần giá và kcal (BR15.1, Q4), không giới hạn 90% (BR15.3, Q6).
