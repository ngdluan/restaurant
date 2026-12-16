# Câu hỏi làm rõ yêu cầu — profile-account-redesign

Nguồn: mô tả ban đầu của bạn và bản quét code (`aidlc/spaces/default/codekb/poc-claude/`).
Những gì đã rõ từ mô tả, không hỏi lại: thiết kế lại trang Profile theo hướng hiện đại; thêm email vào hồ sơ; màn Users chỉ hiện nút "Add account", bấm mới hiện form; form thêm user có thêm email và các trường sẵn sàng cho SSO; admin không được đổi mật khẩu của người khác, người dùng tự đổi ở Profile; SSO Google và xác thực email nằm trong backlog.

## Q1. [Chủ sản phẩm] Email khi tạo tài khoản mới

Cột `email` trong bảng người dùng đã có sẵn nhưng đang để trống ở mọi tài khoản hiện có. Sau này đăng nhập Google sẽ khớp tài khoản theo email, nên ta cần quyết định email có bắt buộc khi admin tạo tài khoản không.

- A. Bắt buộc với tài khoản mới. Tài khoản cũ chưa có email vẫn dùng bình thường và tự điền email ở Profile.
- B. Không bắt buộc. Admin có thể bỏ trống, người dùng điền sau.
- X. Other (please specify)

[Answer]: A

## Q2. [Chủ sản phẩm] Mật khẩu đầu tiên của tài khoản mới

Khi bỏ chức năng admin đặt lại mật khẩu, tài khoản mới vẫn cần một cách đăng nhập lần đầu. Luồng gửi mail và token chưa có (nằm trong backlog).

- A. Admin đặt mật khẩu ban đầu lúc tạo tài khoản (như hiện nay), người dùng tự đổi ở Profile sau khi đăng nhập. Admin không đặt lại được mật khẩu của người đã có tài khoản.
- B. Giống A, và bắt người dùng đổi mật khẩu ngay lần đăng nhập đầu tiên.
- C. Không đặt mật khẩu lúc tạo; tài khoản chỉ đăng nhập được khi có SSO sau này.
- X. Other (please specify)

[Answer]: A

## Q3. [Chủ sản phẩm] Trường người dùng tự sửa ở trang Profile

Hiện Profile chỉ có ảnh đại diện và đổi mật khẩu; chưa hiển thị username, email, và chưa sửa được tên hiển thị.

- A. Hiển thị username (chỉ đọc), vai trò (chỉ đọc); cho sửa tên hiển thị, email và ảnh đại diện; đổi mật khẩu như cũ.
- B. Như A, thêm số điện thoại.
- C. Như A, nhưng email chỉ đọc (chỉ admin sửa).
- X. Other (please specify)

[Answer]: A

## Q4. [Chủ sản phẩm] Admin sửa thông tin của người khác

Sau khi bỏ đặt lại mật khẩu, admin vẫn quản lý tài khoản (vai trò, khoá/mở). Ta cần chốt admin được sửa gì ở hồ sơ của người khác.

- A. Admin sửa được tên hiển thị và email của người khác (để nhập email cho tài khoản cũ, chuẩn bị khớp SSO), không đụng được mật khẩu.
- B. Admin không sửa thông tin hồ sơ của người khác; chỉ người dùng tự sửa.
- X. Other (please specify)

[Answer]: A
