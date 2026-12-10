# Frontend Components — U3 `u3-menu-catalog`

Các màn của U3 trên `apps/web`: M4 (nhóm và món), M5 (form món), M6 (nguyên liệu), và phần mở rộng của C1 và C2. Dùng lại khối UI của U1 và U2 (`packages/ui`: Button, Field, Banner; hộp thoại "Session expired" của U2).

## Cây thành phần

- `/_staff/m4` — `MenuAdminView`
  - `CategoryList`: mỗi dòng có tên, số món, nút lên, xuống, Sửa tên, Xóa; ô tạo nhóm ở đầu danh sách.
  - `DishTable`: lọc theo nhóm; mỗi dòng có ảnh nhỏ hoặc chữ cái đầu, tên, giá bán, nhãn Hidden hoặc Sold out, nút Sửa, Xóa; công tắc Hidden và Sold out ngay trên dòng.
- `/_staff/m5` và `/_staff/m5/$dishId` — `DishFormView`
  - Các ô: tên, nhóm, mô tả, giá bán, giá gốc, kcal, Best Pick, nguyên liệu (nhiều lựa chọn), ảnh.
  - `DiscountPreview`: dòng chỉ đọc "-N%" tính từ giá gốc và giá bán bằng đúng công thức của BR15.3, dùng chung hàm với máy chủ.
- `/_staff/m6` — `IngredientsView`: bảng tên, đơn vị, số món đang dùng; ô tạo; Sửa; Xóa.
- C1 `MenuScreen` (có từ U1): thẻ món mở rộng (`DishCard`) và tab nhóm theo `sortOrder`.
- C2 `DishDetail` (có từ U1): thêm dòng Ingredients.

## Trạng thái và thao tác

| Thành phần | Trạng thái | Thao tác |
|---|---|---|
| `MenuAdminView` | danh sách nhóm, danh sách món, nhóm đang lọc, hộp thoại xác nhận xóa | tải khi vào màn; vẽ lại từ phản hồi của từng thao tác |
| `DishFormView` | giá trị từng ô, lỗi theo ô, file ảnh đã chọn, đang lưu | Lưu gửi JSON rồi ảnh (functional-spec, Luồng 1); lỗi ở ô nào hiện đúng ô đó và giữ nguyên ô khác |
| `IngredientsView` | danh sách, dòng đang sửa, lỗi theo ô | tạo, sửa, xóa; xóa bị từ chối hiện "Used in N dishes" |
| `DishCard` | không có trạng thái riêng | vẽ theo BR18.2 |

Khi gọi API bị `401` hoặc `403` vì phiên hết hạn hoặc đổi vai trò, các màn dùng lại hộp thoại "Session expired" của U2, và form M5 giữ nguyên nội dung đã nhập.

## Kiểm tra form (phía màn hình)

Màn hình chỉ báo sớm, quyết định cuối cùng là của máy chủ (BR15.1 và BR15.3):

- Tên không rỗng và không quá 80 ký tự; mô tả không quá 500; giá bán và giá gốc là số nguyên từ 0 đến 100.000.000; kcal từ 0 đến 10.000 hoặc để trống; giá gốc phải lớn hơn hoặc bằng giá bán.
- Ảnh: chọn file JPEG, PNG hoặc WebP không quá 5 MB; sai thì báo ngay ở ô ảnh, không gửi.
- Tên trùng chỉ máy chủ biết, nên lỗi này hiện sau khi bấm Lưu, ở ô tên.

## Thẻ món (C1)

- Bố cục thẻ: ảnh hoặc ô màu trung tính kèm chữ cái đầu, tên, mô tả, hàng giá, hàng nhãn.
- Hàng giá: giá bán; khi `discountPct >= 1` thêm giá gốc gạch ngang và nhãn "-N%".
- Hàng nhãn: "N kcal" khi `kcal` không rỗng (kể cả "0 kcal"); nhãn Best Pick khi `bestPick`.
- Sold out: thẻ mờ, có chữ "Sold out", nút thêm bị tắt và có `aria-disabled`; trạng thái không chỉ thể hiện bằng màu (NFR10, AC3.1.7).
- Vùng chạm của mọi nút và thẻ tối thiểu 44 px; thao tác được bằng bàn phím.

## Tích hợp API

| Màn | Gọi |
|---|---|
| M4 | `GET /admin/categories`, `GET /admin/dishes`, `POST`, `PATCH`, `DELETE` của nhóm và món, `PATCH /dishes/{id}/availability` |
| M5 | `GET /admin/categories`, `GET /admin/ingredients`, `POST` hoặc `PATCH /admin/dishes`, `PUT` và `DELETE /admin/dishes/{id}/image` |
| M6 | `GET`, `POST`, `PATCH`, `DELETE /admin/ingredients` |
| C1, C2 | `GET /menu` và sự kiện `dish.availability_changed` |

## Ngoài phạm vi của U3

C1w (màn rộng, carousel) và ô tìm món thuộc U4; nhãn Most Ordered và "Suggested for you" thuộc U7; nút W1 Sold out cho Waiter thuộc U5, chỉ dùng route availability do U3 làm.
