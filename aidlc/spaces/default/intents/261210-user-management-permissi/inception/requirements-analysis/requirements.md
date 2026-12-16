# Requirements — Quản lý người dùng, phân quyền và Profile

## Intent Analysis

Mục tiêu: thay màn "Kitchen access" (M9, 4 checkbox theo vai trò) bằng một hệ thống người dùng và phân quyền hoàn chỉnh; thêm màn Profile (đổi mật khẩu, ảnh đại diện); thay "tên · vai trò + nút Log out" trên menu trên bằng avatar. Schema DB phải sẵn sàng cho Google SSO và khách tự đăng ký (backlog, chưa làm giao diện). Khách đặt món và nhân viên quán cùng là `user`, khác nhau ở role và permission. [desc]

Hiện trạng liên quan: `staff_account` (`username` và `password_hash` NOT NULL, `role` enum cứng SuperAdmin/Manager/Waiter/Kitchen), phiên `staff_session` 12 giờ, khách là `guest_device` gắn `table_session` qua QR, quyền ngoài vai trò duy nhất là `kitchen_board_access`, upload có prefix `logo-/dish-/cat-/ing-`, migration kế tiếp là 0007. [codekb: architecture.md, code-structure.md]

## Functional Requirements

### FR1. Mô hình role và permission
- **FR1.1** Hệ thống có một danh mục permission cố định trong mã (định danh ổn định, ví dụ `kitchen.operate`), phủ các hành động hiện do `X_ROLES` kiểm tra, trong đó có các quyền của bảng Kitchen access hiện tại. [Q1][Q2]
- **FR1.2** Role cố định trong mã (SuperAdmin, Manager, Waiter, Kitchen, thêm `customer` cho khách). Mỗi role có bộ permission mặc định. [Q1][Q4]
- **FR1.3** Quản lý có thể bật/tắt từng permission cho từng role qua ma trận role–permission; thay đổi được lưu trong DB và áp dụng từ request kế tiếp. [Q1][Q2]
- **FR1.4** Server kiểm quyền theo permission (không chỉ theo tên role) ở mọi route cần quyền; web chỉ phản chiếu để ẩn/hiện giao diện. [Q1]
- **FR1.5** Ràng buộc an toàn: SuperAdmin luôn giữ toàn bộ permission quản lý người dùng/quyền (không thể tự khoá mình khỏi hệ thống); chỉ người có permission quản lý quyền mới sửa được ma trận. [assumption]

### FR2. Màn Quản lý người dùng
- **FR2.1** Màn thay thế M9 "Kitchen access" và gộp chức năng của màn Accounts (A1) hiện có: tạo tài khoản, đổi vai trò, khoá/mở, đặt lại mật khẩu; vẫn tuân theo quy tắc `canManage/visibleRoles` (không quản lý được người ngang/cao hơn quyền của mình). [Q2][codekb]
- **FR2.2** Màn có ma trận role–permission (FR1.3) và mục "Kitchen access" biến mất khỏi menu. [Q2]
- **FR2.3** Quyền Kitchen access hiện có được migration thành permission tương ứng, không đổi hành vi với dữ liệu hiện tại (thiếu hàng nghĩa là cho phép được giữ nguyên). [Q5]

### FR3. Profile và đổi mật khẩu
- **FR3.1** Mọi người dùng đã đăng nhập mở được màn Profile của chính mình (xem tên hiển thị, vai trò, avatar). [desc]
- **FR3.2** Đổi mật khẩu: nhập mật khẩu hiện tại + mật khẩu mới; sai mật khẩu hiện tại bị từ chối với thông báo chung; mật khẩu mới theo cùng quy tắc độ mạnh như lúc tạo tài khoản. [desc][Q5]
- **FR3.3** Sau khi đổi mật khẩu thành công, mọi phiên khác của user bị thu hồi, phiên hiện tại được giữ. [Q5]
- **FR3.4** Người dùng chỉ đăng nhập bằng mật khẩu mới từ lúc đó; tài khoản không có mật khẩu (sau này SSO) không dùng được luồng đổi mật khẩu cũ. [assumption]

### FR4. Ảnh đại diện (avatar)
- **FR4.1** Người dùng tải ảnh lên bằng cơ chế upload hiện có; thêm prefix `avatar-` cho tên file, bộ lọc đuôi và dọn ảnh mồ côi. [desc][codekb]
- **FR4.2** Avatar hiển thị theo thứ tự ưu tiên: ảnh tải lên → ảnh từ nhà cung cấp SSO (sau này) → mặc định là hình tròn có chữ cái đầu của tên hiển thị với màu nền sinh ổn định từ tên. [Q3][desc]
- **FR4.3** Dữ liệu avatar ghi rõ nguồn (`uploaded` | `provider` | none) và URL, để ảnh Google gắn vào sau mà không đổi cấu trúc. [Q4][desc]
- **FR4.4** Người dùng xoá được ảnh đã tải để quay về mặc định; ảnh cũ được dọn khỏi kho upload. [assumption]

### FR5. Menu trên cùng
- **FR5.1** Phần "tên · vai trò" và nút Log out được thay bằng avatar; bấm vào mở menu gồm tên + vai trò, liên kết Profile và Log out. [desc]
- **FR5.2** `GET /auth/me` trả thêm thông tin avatar và danh sách permission của người gọi để web ẩn/hiện điều hướng. [codekb][assumption]

### FR6. Schema sẵn cho SSO và khách đăng ký
- **FR6.1** Bảng `staff_account` được đổi thành bảng `user` dùng chung cho nhân viên và khách; `username` và `password_hash` cho phép rỗng; thêm `email` (duy nhất khi có), tên hiển thị, `avatar_source`, `avatar_url`; vai trò `customer` có trong enum. [Q4]
- **FR6.2** Thêm bảng `user_identity` (provider, subject duy nhất theo provider, user_id) cho Google SSO sau này. MVP không có giao diện hay route dùng bảng này. [Q4][desc]
- **FR6.3** `guest_device` có cột `user_id` (rỗng được) để khách đăng ký sau này giữ lịch sử đặt món. Luồng khách quét QR hiện tại không đổi. [Q4]
- **FR6.4** Migration 0007 giữ nguyên toàn bộ dữ liệu, id, mật khẩu băm, trạng thái và `is_owner`; các khoá ngoại (`staff_session`, `table_session.opened_by`) vẫn hợp lệ. [Q5][codekb]

## Non-Functional Requirements

- **NFR1** Bảo mật: mật khẩu băm argon2id như hiện tại; đổi mật khẩu không lộ việc username/mật khẩu cũ có tồn tại (thông báo chung) và có giới hạn tần suất thử như `LoginLimiter`. [codekb]
- **NFR2** Phân quyền: 100% route mới (profile, avatar, quản lý quyền) có mục trong `X_ROLES`/bảng permission; thay đổi permission có hiệu lực từ request kế tiếp mà không cần đăng nhập lại. [FR1.4]
- **NFR3** Upload avatar: chỉ nhận ảnh đúng đuôi cho phép, kích thước tối đa bằng giới hạn upload ảnh món hiện có; tên file do server sinh. [codekb]
- **NFR4** Toàn vẹn dữ liệu: migration 0007 chạy trên bản sao DB hiện có không mất hàng nào và đăng nhập tài khoản cũ vẫn thành công (kiểm bằng test); có sao lưu file SQLite trước khi chạy theo thực hành của team. [Q5][team.md]
- **NFR5** Kiểm thử (Minimal, test-after, `bun test`): mỗi yêu cầu FR có ít nhất một test; ưu tiên rule nghiệp vụ: không tự khoá SuperAdmin, thu hồi phiên sau đổi mật khẩu, ma trận quyền có hiệu lực. Lệnh kiểm tra local (lint + tsc + test) xanh trước mỗi commit. [team.md]
- **NFR6** Ngôn ngữ giao diện và định danh mã bằng tiếng Anh theo quy ước của team. [team.md]

## Constraints

- Giữ nguyên stack: Bun, TypeScript strict, Drizzle/SQLite, Biome. [codekb]
- Không dùng dữ liệu khách thật; không ghi cứng bí mật vào mã. [project.md]
- Cookie phiên có cờ Secure nên SSO sau này cần HTTPS và kiểm `ALLOWED_ORIGINS`. [codekb]

## Assumptions

- [assumption] Profile chỉ sửa avatar và mật khẩu trong MVP; tên hiển thị và email sửa qua màn Quản lý người dùng nếu cần (Q2 chỉ chọn ma trận quyền, không chọn thêm email/tìm kiếm/audit).
- [assumption] Cột `email` và `avatar_*` có trong schema nhưng email chưa có giao diện nhập trong MVP.
- [assumption] Permission catalogue cụ thể được chốt ở bước thiết kế, lấy từ các hành động hiện có trong `X_ROLES`.

## Out of Scope (backlog)

- Đăng nhập Google SSO (giao diện, callback, liên kết tài khoản, lấy ảnh từ Google). [desc]
- Khách tự đăng ký, đăng nhập và lịch sử đặt món của khách. [desc]
- Tìm kiếm/lọc/phân trang người dùng, nhật ký audit thao tác, role tuỳ ý trong DB (không chọn ở Q1, Q2).
- Quên mật khẩu qua email.

## Open Questions

- Danh sách permission chi tiết (đặt tên, nhóm) và mặc định theo role: chốt khi thiết kế.
- Có cần chặn đổi vai trò của owner (`is_owner`) bằng permission riêng không: xử lý theo quy tắc hiện tại cho đến khi có yêu cầu khác.

## Sources

- [desc] Initial description: yêu cầu của người dùng về User Management, Profile, avatar, SSO/đăng ký (backlog) và schema.
- [Q1]–[Q5] `requirements-analysis-questions.md` (đã trả lời: Q1 A, Q2 A, Q3 A, Q4 B, Q5 A).
- [codekb] `aidlc/spaces/default/codekb/poc-claude/` (architecture, code-structure, api-documentation).
- [team.md] Testing Posture, Way of Working, Code Style.

## Assumptions & Open Questions

Xem hai mục Assumptions và Open Questions ở trên.
