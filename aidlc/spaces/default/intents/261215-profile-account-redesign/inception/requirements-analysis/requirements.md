# Yêu cầu — Thiết kế lại Profile và quản lý tài khoản (profile-account-redesign)

## Phân tích ý định

Mục tiêu của bạn không chỉ là làm đẹp trang Profile. Bạn đang chuẩn bị nền cho SSO Google và các luồng mật khẩu qua email về sau. Có ba hướng chính:

1. Hồ sơ người dùng đầy đủ hơn, trước hết là email, để sau này khớp tài khoản khi đăng nhập Google và làm các luồng quên mật khẩu, đổi mật khẩu bằng token, xác thực email.
2. Màn quản lý user nhất quán với các màn admin khác (nút "Add" mở form), và form thêm tài khoản có email.
3. Mật khẩu thuộc về từng người dùng: admin không còn đặt lại mật khẩu của người khác.

Hiện trạng trong code (từ bản quét): cột `email` đã có trong bảng `user` nhưng chưa có code nào đọc hoặc ghi; người dùng đã tự đổi được mật khẩu qua `PUT /me/password`; admin đang đặt lại mật khẩu qua `PATCH /admin/accounts/{id}`; form thêm tài khoản luôn hiện sẵn trên màn Accounts.

Quyết định đã chốt qua câu hỏi (xem `requirements-analysis-questions.md`): email bắt buộc với tài khoản mới (Q1); admin đặt mật khẩu ban đầu lúc tạo (Q2); người dùng tự sửa tên hiển thị, email và ảnh (Q3); admin sửa được tên hiển thị và email của người khác (Q4).

## Yêu cầu chức năng

### FR1. Trang Profile hiện đại, đầy đủ thông tin
- **FR1.1** Trang Profile hiển thị ảnh đại diện, tên hiển thị, vai trò (chỉ đọc), username (chỉ đọc) và email.
- **FR1.2** Người dùng sửa được tên hiển thị và email của chính mình và lưu bằng một thao tác; thành công thì giao diện và menu người dùng cập nhật ngay.
- **FR1.3** Người dùng vẫn tải lên và xoá được ảnh đại diện như hiện nay.
- **FR1.4** Người dùng vẫn đổi được mật khẩu của chính mình (nhập mật khẩu hiện tại, mật khẩu mới, nhập lại), nằm trong một khối riêng, rõ ràng.
- **FR1.5** Bố cục chia thành các khối (thông tin hồ sơ, ảnh đại diện, bảo mật), dùng cùng bộ thành phần giao diện và kiểu dáng như các màn admin, hiển thị tốt trên điện thoại lẫn máy tính.
- **FR1.6** Email phải đúng định dạng và chưa được tài khoản khác dùng; nếu sai hoặc trùng, hiện lỗi ngay tại trường email và không lưu.

### FR2. Thêm tài khoản có email
- **FR2.1** Form thêm tài khoản có các trường: username, tên hiển thị, email (bắt buộc), vai trò, mật khẩu ban đầu.
- **FR2.2** Email được cắt khoảng trắng đầu cuối, chuyển chữ thường, kiểm tra định dạng và duy nhất trong hệ thống; trùng thì báo lỗi tại trường email.
- **FR2.3** Mật khẩu ban đầu do admin nhập lúc tạo (8 đến 128 ký tự, như hiện nay).

### FR3. Màn Accounts nhất quán với các màn admin khác
- **FR3.1** Mặc định màn Accounts chỉ hiện danh sách và nút "Add account"; form thêm tài khoản chỉ hiện khi bấm nút, theo cùng mẫu form mở nội tuyến như màn nguyên liệu và danh mục (có Save và Cancel, tự đóng sau khi lưu hoặc huỷ).
- **FR3.2** Thay đổi này áp dụng cho cả màn A1 và tab Users nhúng trong M9.
- **FR3.3** Bảng danh sách tài khoản hiển thị thêm cột email (trống với tài khoản cũ chưa có email).

### FR4. Bỏ việc admin đặt lại mật khẩu của người khác
- **FR4.1** Giao diện không còn nút đặt lại mật khẩu và ô nhập mật khẩu mới trong hàng tài khoản.
- **FR4.2** Máy chủ từ chối mọi yêu cầu admin đổi mật khẩu của tài khoản khác (kể cả gọi API trực tiếp) bằng lỗi rõ ràng.
- **FR4.3** Việc tự đổi mật khẩu (`PUT /me/password`) giữ nguyên hành vi: kiểm tra mật khẩu hiện tại, giới hạn số lần sai, và thu hồi các phiên đăng nhập khác của người đó.
- **FR4.4** Công cụ dòng lệnh khôi phục mật khẩu (`scripts/reset-password.ts`) được giữ lại như đường khôi phục cho người vận hành, cho đến khi có luồng quên mật khẩu qua email.

### FR5. Admin sửa tên hiển thị và email của người khác
- **FR5.1** Admin (theo quyền quản lý tài khoản hiện có) sửa được tên hiển thị và email của tài khoản khác ngay trên màn Accounts.
- **FR5.2** Email nhập ở FR5.1 tuân theo cùng quy tắc kiểm tra như FR2.2.
- **FR5.3** Mỗi lần sửa được ghi vào nhật ký hoạt động admin như các thao tác quản lý tài khoản khác.

### FR6. Dữ liệu hồ sơ có sẵn cho giao diện
- **FR6.1** Thông tin người dùng hiện tại (`/auth/me`) trả thêm username và email.
- **FR6.2** Dữ liệu tài khoản trả cho admin có thêm email.
- **FR6.3** Tài khoản cũ chưa có email vẫn đăng nhập và dùng bình thường; không có thao tác nào buộc điền email để tiếp tục làm việc.

## Yêu cầu phi chức năng

- **NFR1** Bảo mật truy cập: người dùng chỉ sửa được hồ sơ của chính mình qua đường dành cho người dùng; chỉ vai trò có quyền quản lý tài khoản mới sửa được hồ sơ người khác. Kiểm thử phải chứng minh một người dùng thường gửi yêu cầu sửa hồ sơ của người khác bị từ chối.
- **NFR2** Kiểm tra đầu vào ở biên máy chủ: email không vượt quá 254 ký tự, tên hiển thị không rỗng; yêu cầu có trường lạ bị từ chối, theo cách các lược đồ hiện có đang làm.
- **NFR3** Không lộ email của người dùng cho vai trò không có quyền xem danh sách tài khoản; không ghi email hay mật khẩu vào nhật ký dạng văn bản.
- **NFR4** Nhất quán giao diện: màn Profile và form thêm tài khoản dùng các thành phần chung (`Field`, `Input`, `Banner`, `Card`, `Button`) và đặt `data-testid` theo quy ước hiện có; chuỗi giao diện bằng tiếng Anh theo quy ước của nhóm.
- **NFR5** Khả năng dùng: mọi trường có nhãn; lỗi hiện cạnh trường; thao tác hoàn tất được chỉ bằng bàn phím.
- **NFR6** Không cần di chuyển dữ liệu (cột `email` đã có). Nếu phát sinh thay đổi lược đồ DB, phải sao lưu SQLite trước khi chạy migration, theo thực hành triển khai của nhóm.
- **NFR7** Chất lượng: lệnh kiểm tra cục bộ (Biome, `tsc --noEmit`, `bun test`) phải xanh; các test hiện có bị ảnh hưởng bởi việc bỏ đặt lại mật khẩu được cập nhật hoặc thay thế (danh sách ở phần Câu hỏi mở), không bị xoá để qua mặt.

## Ràng buộc

- Chạy trên ngăn xếp hiện có (Bun, TypeScript strict, SQLite, giao diện React trong `apps/web`); dùng Biome để định dạng và lint.
- Chưa có dịch vụ gửi email; mọi tính năng cần gửi mail nằm ngoài phạm vi.
- Theo quy tắc dự án: không ghi cứng khoá hay bí mật vào mã, không dùng dữ liệu khách hàng thật trong demo.
- Làm trên nhánh `claude`, commit trực tiếp, không dùng pull request.

## Giả định

- Đổi email ở Profile không đòi mật khẩu hiện tại, vì email chưa được xác thực và chưa có luồng nào dùng nó để khôi phục tài khoản. Cần xem lại khi thêm xác thực email.
- Email chưa xác thực nên khi làm SSO Google sau này không được tự động liên kết tài khoản chỉ dựa vào email khi chưa có bước xác thực (nguy cơ chiếm tài khoản); phần này thuộc backlog SSO.
- Mật khẩu của người đã tạo chỉ có hai đường: tự đổi ở Profile, hoặc người vận hành chạy công cụ dòng lệnh khôi phục, cho đến khi có luồng quên mật khẩu qua email.
- Mỗi tài khoản có tối đa một email; không có nhiều email hay email phụ.

## Ngoài phạm vi

- Luồng quên mật khẩu, đổi mật khẩu bằng token, xác thực email (backlog, chờ chọn dịch vụ gửi mail).
- Tích hợp SSO Google, các route và màn hình cho bảng `user_identity`, và việc khớp tài khoản theo email.
- Chọn và tích hợp dịch vụ gửi email.
- Số điện thoại và các trường hồ sơ khác ngoài tên hiển thị, email, ảnh.
- Làm email bắt buộc cho tài khoản đã tồn tại, hoặc ràng buộc `NOT NULL` ở cột DB.

## Câu hỏi mở (chuyển cho các bước sau)

- Test cần cập nhật khi bỏ đặt lại mật khẩu: `packages/core/test/staff-access-admin.test.ts`, `apps/server/test/admin-routes.test.ts`, `packages/contracts/test/contracts.test.ts`, `apps/web/test/a1.test.tsx`, và e2e `apps/server/test/e2e/admin.test.ts`.
- Cách sửa tên hiển thị và email của người khác trên giao diện (sửa trên dòng, hay nút "Edit" mở form) sẽ do bước thiết kế chọn, theo mẫu của màn nguyên liệu.
