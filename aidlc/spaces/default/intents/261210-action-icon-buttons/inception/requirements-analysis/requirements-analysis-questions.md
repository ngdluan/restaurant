# Requirements Analysis Questions

Context: nút hành động trong cột Actions của các bảng quản trị (Edit, Delete, bật/tắt Sold out / Hidden, Move up/down) đang dùng chữ. Yêu cầu: thay bằng icon lucide-react và quy chuẩn thành một component dùng chung.

## Q1. [Sản phẩm] Phạm vi các màn hình được đổi sang icon

Nút hành động ở cột Actions của 4 bảng quản trị (accounts, ingredients, menu/dishes, tables) chắc chắn được đổi. Còn các nút chữ khác thì sao?

A. Chỉ nút trong cột Actions của các bảng quản trị (Edit, Delete, Reset password, bật/tắt Sold out/Hidden)
B. Như A, cộng thêm các nút hành động trong danh sách khác (đơn hàng, waiter, giỏ hàng) khi chúng là hành động cấp dòng
C. Như A, nhưng nút chính của form (Add, Save, Cancel) vẫn giữ chữ
X. Other (please specify)

[Answer]: B. Bên cạnh đó, nếu một số nơi icon không làm rõ nghĩa của button thì cần text ngắn để người dùng biết được.

## Q2. [Thiết kế] Cách hiển thị nhãn của nút icon

Nút chỉ có icon thì người dùng không thấy chữ. Nên hiển thị thế nào?

A. Chỉ icon, kèm tooltip trình duyệt (`title`) và `aria-label` (khớp với KitchenItemCard)
B. Icon kèm chữ ngắn ở màn hình rộng, chỉ icon ở màn hình hẹp
C. Chỉ icon, không tooltip (chỉ `aria-label`)
X. Other (please specify)

[Answer]: A

## Q3. [Phát triển] Nơi đặt component chuẩn

`lucide-react` hiện chỉ có trong `apps/web`, chưa có trong `packages/ui` (nơi có `Button`).

A. Tạo `IconButton` trong `apps/web` (dùng `Button` từ `@app/ui` và icon lucide), không đụng `packages/ui`
B. Thêm `lucide-react` vào `packages/ui` và đặt `IconButton` ở đó
X. Other (please specify)

[Answer]: X. Ở đâu tiện và dễ maintain sau này là được (người làm để trợ lý chọn). Trợ lý chọn B: `packages/ui`, vì `Button` và biến thể đã ở đó, một nơi duy nhất để bảo trì.
