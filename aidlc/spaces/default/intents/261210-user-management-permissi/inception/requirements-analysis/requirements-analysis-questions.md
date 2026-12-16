# Requirements Analysis — Câu hỏi làm rõ

Ngữ cảnh: thay màn "Kitchen access" (M9) bằng màn Quản lý người dùng đầy đủ có quyền (permission); thêm màn Profile (đổi mật khẩu, ảnh đại diện); đổi tên + nút Log out trên menu thành avatar; schema DB phải sẵn cho SSO Google và khách tự đăng ký (backlog), khách và nhân viên đều là `user` khác nhau ở role/permission.

## Q1. [Sản phẩm] Mô hình quyền (role và permission)

Hiện có 4 vai trò cố định (SuperAdmin, Manager, Waiter, Kitchen) và quyền duy nhất ngoài vai trò là 4 checkbox "Kitchen access". Bạn muốn quản lý quyền theo kiểu nào trong MVP?

- A. Vai trò vẫn cố định trong mã; mỗi vai trò có sẵn một bộ permission mặc định, và quản lý có thể bật/tắt từng permission cho từng vai trò (thay thế đúng chức năng của Kitchen access, mở rộng cho toàn hệ thống).
- B. Role là dữ liệu trong DB (tạo/sửa/xoá role tuỳ ý), mỗi role gắn một tập permission; user gán một role.
- C. Vai trò cố định và permission cố định trong mã, không chỉnh trong giao diện; màn quản lý chỉ tạo/khoá/đổi vai trò user.
- X. Other (please specify)

[Answer]: A

## Q2. [Sản phẩm] Phạm vi màn Quản lý người dùng trong MVP

Màn Accounts (A1) hiện đã có: tạo tài khoản, đổi vai trò, khoá/mở, đặt lại mật khẩu. Ngoài các chức năng đó, màn mới cần gì thêm? (chọn nhiều)

- A. Ma trận role–permission chỉnh sửa được (thay màn Kitchen access, bỏ route M9 khỏi menu).
- B. Tìm kiếm, lọc theo vai trò/trạng thái, phân trang danh sách người dùng.
- C. Thêm email (tuỳ chọn), tên hiển thị và ảnh đại diện vào form tạo/sửa người dùng.
- D. Ghi nhật ký (audit) các thao tác nhạy cảm: đổi vai trò, đổi permission, khoá, đặt lại mật khẩu.
- X. Other (please specify)

(select all that apply)

[Answer]: A

## Q3. [Sản phẩm] Ảnh đại diện mặc định

Bạn viết "nếu không có ảnh thì dùng ảnh của user". Khi người dùng chưa tải ảnh và chưa có ảnh từ Google, hiển thị gì?

- A. Hình tròn có chữ cái đầu của tên hiển thị, màu nền sinh ổn định từ tên (không cần tệp ảnh).
- B. Một ảnh người mặc định chung (icon) cho mọi user.
- X. Other (please specify)

[Answer]: A

## Q4. [Dữ liệu] Chuẩn bị schema cho SSO và khách tự đăng ký

Hiện `staff_account` có `username` và `password_hash` bắt buộc, khách là `guest_device` riêng. Để schema sẵn sàng cho Google SSO và khách đăng ký mà MVP chưa làm giao diện, bạn chọn hướng nào?

- A. Đổi `staff_account` thành bảng `user` chung: `username` và `password_hash` cho phép rỗng, thêm `email`, `avatar_url`/`avatar_source`; thêm bảng `user_identity` (provider, subject) cho Google; vai trò khách (`customer`) có trong enum nhưng luồng khách quét QR hiện tại giữ nguyên (`guest_device` chưa đụng).
- B. Giống A, và đồng thời gắn `guest_device` với `user` (cột `user_id` rỗng được) để sau này khách đăng ký giữ được lịch sử đặt món.
- C. Giữ `staff_account`, chỉ thêm cột avatar và email; SSO và khách làm bảng riêng sau.
- X. Other (please specify)

[Answer]: B

## Q5. [Vận hành] Dữ liệu cũ và đổi mật khẩu

- Migration phải giữ nguyên tài khoản, mật khẩu và quyền Kitchen access hiện có (chuyển `kitchen_board_access` thành permission tương ứng).
- Đổi mật khẩu ở Profile: người dùng nhập mật khẩu hiện tại và mật khẩu mới. Sau khi đổi thì các phiên khác bị thu hồi, phiên hiện tại giữ.

Bạn đồng ý cả hai quy tắc trên?

- A. Đồng ý cả hai.
- B. Đồng ý migration; sau đổi mật khẩu thu hồi cả phiên hiện tại (bắt đăng nhập lại).
- X. Other (please specify)

[Answer]: A
