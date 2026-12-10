# Yêu cầu quan sát được — U3 `u3-menu-catalog`

Nguồn: NFR14 trong `requirements.md`; BR15.9 trong `rules.md`; nền của U1 và U2 (NFR14.1–NFR14.10). Mã số nối tiếp mã của U2.

U3 dùng lại nhật ký JSON ra stdout, `request id` và `admin.action` của U1 và U2; không thêm công cụ giám sát.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.13 | Mỗi thao tác ghi thành công của U3 ghi một dòng `admin.action` (NFR14.8 của U2) với tên thao tác (`dish.create`, `dish.update`, `dish.delete`, `dish.archive`, `dish.image.put`, `dish.image.delete`, `dish.availability`, `category.create`, `category.update`, `category.move`, `category.delete`, `ingredient.create`, `ingredient.update`, `ingredient.delete`), id đối tượng và id người thao tác. Dòng không chứa nội dung ảnh, mô tả hay tên đầy đủ của món. | Test: bắt dòng nhật ký của từng thao tác, kiểm trường và không có nội dung nhạy cảm |
| NFR14.14 | Lỗi từ chối của U3 (`NAME_TAKEN`, `CONFLICT_IN_USE`, `VALIDATION_FAILED` ở ô ảnh) vẫn ghi `request id` và mã lỗi theo NFR14.5 của U1 để truy được khi Quản lý báo "không lưu được". Mã `NAME_TAKEN` mới được thêm vào danh sách mã lỗi dùng chung. | Test: mỗi lỗi sinh một dòng nhật ký có mã |
| NFR14.15 | Khi dọn ảnh mồ côi lúc khởi động (NFR4.7) có file bị xóa, ghi dòng `uploads.purged` đã có ở `server.ts` (kèm tiền tố đã dọn) với số file; không có file thì không ghi gì. `purgeOrphanLogos` hiện chỉ dọn tiền tố `logo-`, nên Code Generation thêm hàm dọn cho `dish-` (so với `Dish.imagePath`, kể cả món đã lưu trữ). | Test dọn mồ côi bắt dòng nhật ký |
| NFR14.16 | Khi `ensureNameKeys` đổi khóa hoặc dừng vì trùng, ghi một dòng `name_keys.updated` hoặc `name_keys.conflict` với số dòng đổi và tên trùng. | Test migration bắt dòng nhật ký |

Không đặt cảnh báo hay bảng điều khiển riêng cho U3.
