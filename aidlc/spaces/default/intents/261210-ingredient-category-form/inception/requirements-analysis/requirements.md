# Yêu cầu — Cập nhật form Add Ingredient và Add Category

## Intent analysis

Người dùng muốn form thêm/sửa Category và Ingredient (trang quản lý menu) theo bố cục phổ biến: hai cột, ảnh ở cột trái nhỏ hơn, thông tin cần nhập ở cột phải rộng hơn. Form Category cần có tiêu đề. Khi chưa có ảnh, chỉ hiện placeholder và placeholder đó là nút thêm ảnh, bỏ nút "Add image" riêng vì trùng lặp. Đây là thay đổi giao diện thuần; không đổi dữ liệu hay API.

## Functional requirements

### FR1. Tiêu đề form Category
- FR1.1 Form Category hiện tiêu đề phía trên: "Add category" khi thêm mới, "Edit category" khi sửa. [Q1: C]
- FR1.2 Giữ nguyên các trường dữ liệu hiện có (name, description, image); không thêm cột `title` vào DB. [Q1: C]

### FR2. Bố cục hai cột (Category và Ingredient)
- FR2.1 Form Category và form Ingredient dùng cùng một bố cục hai cột: cột trái là ảnh, cột phải là các trường nhập. [desc]
- FR2.2 Cột trái nhỏ hơn cột phải theo tỉ lệ 1:3. [Q2: C]
- FR2.3 Trên màn hình nhỏ, hai cột xếp chồng (ảnh trên, trường nhập dưới). [assumption: theo mẫu trang sửa món `dish-form-view.tsx`]
- FR2.4 Các nút Save/Cancel và thông báo lỗi hiện có được giữ, nằm ở cột phải hoặc dưới form. [assumption]

### FR3. Ảnh trong form
- FR3.1 Chưa có ảnh: chỉ hiện một placeholder bấm được (nút `type="button"`, có `aria-label`, vùng chạm tối thiểu 44px); bấm vào mở ngăn chọn ảnh hiện có. Không còn nút "Add image" riêng. [desc]
- FR3.2 Đã có ảnh: hiện ảnh ở cột trái; các điều khiển Change image và Remove image dùng icon (kèm `aria-label`). [Q3: B]
- FR3.3 Vị trí điều khiển khi đã có ảnh: nút icon đặt phủ lên ảnh (absolute), hiện khi hover hoặc focus; trên thiết bị cảm ứng (không có hover) luôn hiện để vẫn thao tác được. [Q3: "xem xét" overlay; assumption cho thiết bị cảm ứng]
- FR3.4 Hành vi lưu ảnh không đổi: ngăn chọn ảnh chỉnh bản nháp, chỉ lưu form mới ghi ảnh; tìm kiếm Pixabay không submit form chứa nó. [codekb]

## Non-functional requirements

- NFR1 Hỗ trợ bàn phím và trình đọc màn hình: mọi nút ảnh có nhãn truy cập được và focus ring; phần tử overlay hiện khi focus.
- NFR2 Vùng chạm tối thiểu 44px cho placeholder và nút ảnh (NFR9.1 của dự án).
- NFR3 Giao diện dùng chuỗi tiếng Anh (team.md); `bun run verify` (Biome, tsc strict, bun test) xanh trước commit.

## Constraints

- Dùng lại thành phần hiện có (`ImageField`, `ImageDrawer`, các primitive UI); không thêm thư viện.
- Giữ các `data-testid` hiện có trừ khi đổi có chủ đích; cập nhật test ở `menu-admin-tabs.test.tsx`, `m4.test.tsx`, `m6.test.tsx` cho khớp markup mới.
- Không thay đổi DB, contracts, API (không cần migration).

## Assumptions

- "Title" nghĩa là tiêu đề form, theo lựa chọn Q1 C.
- Placeholder dùng mẫu ô dashed bấm được của `dish-carousel.tsx`.

## Out of scope

- Thêm cột `title` vào Category; i18n; đổi trang sửa món; thay đổi logic upload/Pixabay.

## Open questions

- Không còn.
