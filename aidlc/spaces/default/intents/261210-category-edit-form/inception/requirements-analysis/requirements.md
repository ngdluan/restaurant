# Requirements: sửa lỗi form danh mục ở màn menu (M4)

## Sources

- Initial description: mô tả lỗi của người dùng về màn menu `/m4` [desc]
- Workflow-selected scope: bugfix [scope]
- Câu trả lời Q1 (sửa cả M4 và M6) và Q2 (có nút Cancel) [Q1][Q2]
- Kho kiến thức code: `aidlc/spaces/default/codekb/poc-claude/business-overview.md`, `architecture.md`, `code-structure.md`, và bản quét `inception/reverse-engineering/developer-scan.md`

## Intent analysis

Người dùng quản trị menu muốn sửa và thêm ảnh cho danh mục mà không mất dữ liệu đang nhập. Hiện tại, khi sửa một danh mục có sẵn rồi bấm "add image" và chọn ảnh từ Pixabay, các ô trong form bị xoá trắng. Người dùng cũng muốn màn menu mở ở tab Dishes và form danh mục chỉ hiện khi cần. Đây là sửa lỗi (bugfix) cộng với hai điều chỉnh giao diện đi kèm.

Nguyên nhân gốc (giả thuyết từ đọc mã, độ tin cậy cao, chưa tái hiện bằng chạy app): form tìm kiếm Pixabay (`image-drawer.tsx:276-282`) nằm trong cây React của form danh mục (`menu-admin-view.tsx:357`) qua Portal, nên sự kiện submit nổi bọt lên `submitCategory`, lưu danh mục ngoài ý muốn rồi gọi `resetCategoryForm()` (`routes/_staff.m4.tsx:57-88`). Xem `architecture.md` và `code-structure.md` trong kho kiến thức.

## Functional requirements

### FR1. Sửa và thêm ảnh danh mục không làm mất dữ liệu form

- FR1.1: Khi sửa một danh mục có sẵn, người dùng bấm "add image" rồi chọn ảnh từ Pixabay thì các ô tên, mô tả và ảnh vẫn giữ nguyên giá trị đã load hoặc đã nhập; ảnh đã chọn xuất hiện trong form.
- FR1.2: Tìm kiếm Pixabay (bấm Search hoặc nhấn Enter trong ô tìm kiếm) không kích hoạt lưu danh mục và không reset form danh mục.
- FR1.3: Người dùng có thể thêm ảnh cho danh mục mới và sửa ảnh cho danh mục có sẵn, rồi bấm Save để lưu ảnh cùng các trường khác.

### FR2. Tab mặc định của màn menu là Dishes

- FR2.1: Khi mở màn menu M4, tab Dishes đang active mặc định, thay vì Categories.
- FR2.2: Người dùng vẫn chuyển được sang các tab khác (gồm Categories) như hiện tại.

### FR3. Form danh mục chỉ hiện theo yêu cầu

- FR3.1: Trong tab Categories, form tạo/sửa danh mục không tự động mở.
- FR3.2: Có nút "Add category" ở tab Categories; bấm vào thì mở form ở chế độ tạo mới.
- FR3.3: Bấm icon sửa của một danh mục thì mở form ở chế độ sửa, đã load dữ liệu danh mục đó.
- FR3.4: Sau khi bấm Add/Save thành công, form đóng và danh sách danh mục hiển thị lại kết quả mới.
- FR3.5: Form có nút Cancel; bấm Cancel thì đóng form và bỏ thay đổi chưa lưu [Q2].

### FR4. Cùng mẫu lỗi ở màn nguyên liệu (M6)

- FR4.1: Ở màn nguyên liệu (`ingredients-view.tsx`), chọn ảnh từ Pixabay không được kích hoạt submit của form cha và không xoá dữ liệu form [Q1].

## Non-functional requirements

- NFR1: Tính đúng đắn: không có lần lưu hoặc tạo danh mục (PATCH/POST) nào xảy ra do thao tác trong drawer ảnh; kiểm chứng bằng test hồi quy mô phỏng submit lồng.
- NFR2: Tương thích: các hành vi khác của M4 (tab Dishes, Ingredients, chọn ảnh ở màn món M5) giữ nguyên; bộ test hiện có vẫn xanh sau khi cập nhật các test khoá hành vi cũ.
- NFR3: Chất lượng mã: lệnh kiểm tra local (Biome, `tsc --noEmit`, `bun test`) xanh trước khi commit, theo thực hành của nhóm.

## Constraints

- Làm trong nhánh `claude`, commit thẳng, không pull request (thực hành của nhóm).
- Chuỗi giao diện và định danh bằng tiếng Anh.
- Không dùng dữ liệu khách hàng thật khi kiểm thử; không ghi cứng khoá API (Pixabay) vào mã.

## Assumptions

- [assumption] Nguyên nhân gốc là submit lồng nổi bọt qua Portal như đã nêu; sẽ xác nhận bằng test hồi quy ở Code Generation. Lý do: quét chỉ đọc mã, chưa chạy app.
- [assumption] "Add category" là nút mới (hiện chưa có) đặt ở đầu tab Categories.
- [assumption] Tab Dishes đã tồn tại và hoạt động; chỉ đổi giá trị mặc định.

## Out of scope

- Thiết kế lại giao diện màn menu ngoài ba điểm FR1-FR3.
- Thay đổi API server hoặc schema dữ liệu.
- Sửa màn món (M5), vốn không dính lỗi này.

## Open questions

- None.
