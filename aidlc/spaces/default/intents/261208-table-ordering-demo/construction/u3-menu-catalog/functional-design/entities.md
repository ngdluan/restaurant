# Entities — U3 `u3-menu-catalog`

U3 không tạo bảng mới. `Category`, `Dish` và `Ingredient` đã do U1 tạo (xem `construction/u1-walking-skeleton/functional-design/entities.md`, với `components.md` cho chủ sở hữu là MenuCatalog); U3 thêm thao tác quản trị lên chúng và **ba cột mới** để giữ tên không trùng (Q2). Phạm vi U3 lấy từ `unit-of-work.md`, `unit-of-work-story-map.md`, `stories.md` (US1.4, US7.1, US8.1, phần của US3.1) và `requirements.md` (FR9, FR11.1, FR12, FR4.6); các câu trả lời Q1–Q6 nằm ở `functional-design-questions.md`.

```yaml
entities:
  - name: Category
    owner: MenuCatalog
    description: Nhóm món. U1 tạo bản ghi mẫu và chỉ đọc; U3 cho tạo, đổi tên, sắp xếp và xóa. Thêm một cột để giữ tên không trùng.
    attributes:
      - { name: nameKey, type: string, required: true, constraints: "dẫn xuất từ name: cắt khoảng trắng đầu cuối, chuẩn hóa NFC, chữ thường theo tiếng Việt; máy chủ tự tính ở mỗi lần tạo hoặc đổi tên, không nhận từ người dùng" }
      - { name: name, type: string, required: true, min: 1, max: 60, constraints: "đã cắt khoảng trắng đầu cuối" }
      - { name: sortOrder, type: integer, required: true, constraints: "thứ tự hiển thị; nhóm mới nhận giá trị lớn nhất hiện có cộng 1; nút lên hoặc xuống đổi chỗ với nhóm kề (BR16.2, BR16.3)" }
      - { name: archived, type: boolean, required: true, default: false, constraints: "chỉ đặt true khi xóa nhóm mà nhóm chỉ còn món đã lưu trữ (BR16.4)" }
    constraints:
      - "nameKey duy nhất trong các nhóm chưa lưu trữ (BR16.1)"
      - "Nhóm đã lưu trữ không hiện ở menu khách hay màn quản trị và không giữ tên: tạo nhóm mới trùng tên là được"
    relationships:
      - { to: Dish, cardinality: "1..N", direction: owns }

  - name: Dish
    owner: MenuCatalog
    description: Món. U1 tạo mọi cột và đọc; U3 cho tạo, sửa, bật tắt Hidden và Sold out, tải ảnh, gắn nguyên liệu và xóa hay lưu trữ. Giá bán và giá gốc do người làm nhập; % giảm do hệ thống tính (Q1, Q5). Thêm một cột để giữ tên không trùng.
    attributes:
      - { name: nameKey, type: string, required: true, constraints: "dẫn xuất từ name như Category.nameKey" }
      - { name: name, type: string, required: true, min: 1, max: 80, constraints: "đã cắt khoảng trắng đầu cuối (FR9.2)" }
      - { name: categoryId, type: reference, required: true, references: "Category", constraints: "nhóm chưa lưu trữ" }
      - { name: description, type: string, required: false, max: 500 }
      - { name: sellingPrice, type: money, required: true, min: 0, max: 100000000, constraints: "số nguyên VND; là giá khách trả và giá chốt lúc đặt (FR4.6)" }
      - { name: originalPrice, type: money, required: false, min: 0, max: 100000000, constraints: "để trống nghĩa là bán nguyên giá, không có khuyến mãi; có giá trị thì phải lớn hơn hoặc bằng sellingPrice (BR15.3)" }
      - { name: discountPct, type: integer, required: true, default: 0, min: 0, max: 100, constraints: "do hệ thống tính từ originalPrice và sellingPrice, làm tròn gần nhất (Q5); người dùng không gửi; 0 khi không có originalPrice (BR15.3)" }
      - { name: kcal, type: integer, required: false, min: 0, max: 10000, constraints: "để trống khác 0 (AC7.1.4)" }
      - { name: bestPick, type: boolean, required: true, default: false }
      - { name: imagePath, type: string, required: false, constraints: "tên file ngẫu nhiên do máy chủ sinh trong thư mục uploads với tiền tố dish-; không bao giờ lấy từ tên file người dùng (BR15.4)" }
      - { name: hidden, type: boolean, required: true, default: false, constraints: "độc lập với soldOut (FR9.4); chỉ Manager và SuperAdmin đổi (BR15.5)" }
      - { name: soldOut, type: boolean, required: true, default: false, constraints: "độc lập với hidden; Waiter, Manager và SuperAdmin đổi (BR15.5)" }
      - { name: archived, type: boolean, required: true, default: false, constraints: "đặt true khi xóa món đã từng được đặt; không quay lại (BR15.6)" }
      - { name: everOrdered, type: boolean, required: true, default: false, constraints: "do Ordering đặt khi tạo đơn (ADR-009); U3 chỉ đọc" }
      - { name: ingredientIds, type: list, required: true, default: "[]", constraints: "danh sách id Ingredient không trùng, tối đa 30; thứ tự gắn là thứ tự hiển thị (BR15.8)" }
      - { name: embedding, type: list, required: false, constraints: "luôn để trống; không có thao tác nào ghi trường này (AC8.1.4, FR12.3)" }
    constraints:
      - "nameKey duy nhất trong các món chưa lưu trữ, trên toàn menu (BR15.2)"
      - "originalPrice rỗng thì discountPct = 0"
      - "Món đã lưu trữ không hiện ở menu khách hay màn quản trị và không giữ tên"
    relationships:
      - { to: Category, cardinality: "N..1", direction: belongs-to }
      - { to: Ingredient, cardinality: "N..N", direction: references }

  - name: Ingredient
    owner: MenuCatalog
    description: Nguyên liệu. U1 tạo bản ghi và cột; U3 cho tạo, sửa, xóa và gắn vào món. Thêm một cột để giữ tên không trùng (AC8.1.1).
    attributes:
      - { name: nameKey, type: string, required: true, constraints: "dẫn xuất từ name như Category.nameKey" }
      - { name: name, type: string, required: true, min: 1, max: 60 }
      - { name: unit, type: string, required: false, max: 20, constraints: "văn bản tự do, ví dụ g, ml" }
    constraints:
      - "nameKey duy nhất (BR17.1). Chỉ mục duy nhất trên name của U1 phân biệt hoa thường, nên được thay bằng chỉ mục trên nameKey"
    relationships:
      - { to: Dish, cardinality: "N..N", direction: referenced-by }
```

## Tóm tắt

- **Thêm mới:** `Category.nameKey`, `Dish.nameKey`, `Ingredient.nameKey`.
- **Đổi chỉ mục:** chỉ mục duy nhất `ingredient.name` của U1 được thay bằng chỉ mục duy nhất trên `Ingredient.nameKey`; thêm chỉ mục duy nhất trên `Category.nameKey` (chưa lưu trữ) và trên `Dish.nameKey` (chưa lưu trữ).
- **Không đổi cấu trúc:** mọi cột khác của `Category`, `Dish` và `Ingredient` đã có từ U1 (`originalPrice`, `kcal`, `bestPick`, `imagePath`, `hidden`, `soldOut`, `archived`, `everOrdered`, `ingredientIds`, `embedding`, `sortOrder`).
- **`discountPct`:** ở U1 cột này cho phép rỗng và không có giá trị mặc định (SQLite không đổi được điều đó bằng ALTER). "Bắt buộc, mặc định 0" ở trên là quy ước của lớp ứng dụng: mọi lần ghi của U3 đặt số nguyên, migration điền 0 cho dòng đang rỗng, và mọi chỗ đọc coi rỗng như 0.
- **Thay đổi so với yêu cầu:** `discountPct` không còn là trường người dùng nhập mà do hệ thống tính (Q1, Q5), và giới hạn 90% bị bỏ (Q6). Các tài liệu thượng nguồn cần sửa theo được liệt kê ở `functional-spec.md`, mục "Sửa tài liệu thượng nguồn".

## Migration của U3

Thứ tự bắt buộc, trong cùng cách làm với U2 (`db:migrate`, `demo`, `startServer`):

1. **Kiểm trùng trước khi sao lưu:** đọc tên của nhóm, món và nguyên liệu chưa lưu trữ và tính khóa gần đúng giống cách file SQL sẽ điền ở bước 3 (`lower(trim(name))`). Có hai bản ghi trùng khóa đó trong cùng thực thể thì dừng, báo tên trùng và không đổi gì, vì chỉ mục ở bước 3 sẽ không tạo được.
2. **Sao lưu SQLite** như U2.
3. **File SQL migration** (do `drizzle-kit generate` sinh, như `0001` của U2): thêm ba cột `name_key TEXT NOT NULL DEFAULT ''`; điền ngay `name_key = lower(trim(name))` cho mọi dòng; điền `discount_pct = 0` ở dòng đang rỗng; bỏ chỉ mục duy nhất `ingredient_name_unique` của U1 (có trong `drizzle/0000` và `.unique()` của schema); rồi tạo ba chỉ mục duy nhất `category_active_name_key` và `dish_active_name_key` (trên `name_key`, điều kiện `archived = 0`) và `ingredient_name_key` (không điều kiện, vì nguyên liệu không có cờ lưu trữ). Điền trước khi tạo chỉ mục là điều làm cho việc tạo chỉ mục thành công khi đã có nhiều dòng.
4. **Chỉnh khóa đầy đủ bằng TypeScript** (`ensureNameKeys`, giống `ensureTableKeys` của U2): tính lại `nameKey` đầy đủ (NFC và chữ thường tiếng Việt) cho mọi dòng, làm hai pha với khóa tạm `\u0000<id>` để khóa cũ và mới không va nhau giữa chừng. Hai bản ghi chỉ trùng khi tính khóa đầy đủ (khác dấu hay dạng NFC) thì dừng và báo tên trùng. Hàm chạy ở `db-migrate`, `demo` và `startServer`, mỗi lần chạy.
5. **Mọi lần ghi sau đó** tính `nameKey` bằng hàm TypeScript dùng chung; chỉ mục ở bước 3 là chốt cuối.
6. **Dữ liệu mẫu:** `packages/core/src/demo-setup/seed.ts` hiện thêm nhóm, nguyên liệu và món không có `nameKey` và tìm món theo `name`; phải đổi để ghi `nameKey` và tìm theo `nameKey`, nếu không seed vi phạm NOT NULL hoặc tạo trùng.
- **Ảnh:** lưu file trên đĩa trong thư mục uploads của U2, URL dạng `/uploads/{imagePath}` (khớp `toDish` của U1); không thêm cột kiểu ảnh vì kiểu suy từ phần đuôi tên file.
- **Nguồn các thuộc tính mới:** FR9.1 và Q2 (tên không trùng), nhận xét review của U2 về tên có dấu.
- Migration của U3: xem mục "Migration của U3" ở trên.
