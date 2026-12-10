# Business Rules — U2 `u2-staff-shop-floor`

Quy tắc của U2 đánh số từ nhóm BR11 trở đi để không trùng BR1–BR9 của U1. Nguồn là `requirements.md` và câu trả lời Q1–Q5 trong `functional-design-questions.md`.

```yaml
rules:
  # ---- BR11: Tài khoản nhân viên (StaffAccess, màn A1) ----
  - id: BR11.1
    statement: Phạm vi quyền tạo tài khoản và đổi vai trò theo bảng phân quyền.
    category: authorization
    applies_to: StaffAccount
    trigger: POST /admin/accounts; PATCH /admin/accounts/{id} có role
    logic: >-
      IF người thao tác là SuperAdmin THEN được tạo mọi vai trò trừ SuperAdmin và đổi vai trò giữa Manager, Waiter, Kitchen.
      IF người thao tác là Manager THEN chỉ được tạo Waiter hoặc Kitchen và chỉ đổi vai trò giữa Waiter và Kitchen;
      IF vai trò mới hoặc vai trò hiện tại của tài khoản đích là Manager hoặc SuperAdmin THEN từ chối.
    violation: 403 FORBIDDEN "You don't have access"
    source: FR1.6, FR1.2, AC1.5.1, AC1.5.2
  - id: BR11.2
    statement: Tên đăng nhập không được trùng.
    category: validation
    applies_to: StaffAccount.username
    trigger: POST /admin/accounts
    logic: IF đã có tài khoản cùng username sau khi chuẩn hóa (BR11.9) THEN từ chối; việc kiểm và ghi nằm trong cùng một giao dịch ghi
    violation: 409 USERNAME_TAKEN, thông điệp "This username is taken." (khớp AC1.5.3; contract-summary ghi mã lỗi, chữ thông điệp theo AC); không tạo gì
    source: FR1.6, AC1.5.3
  - id: BR11.3
    statement: Tài khoản chủ (isOwner) được bảo vệ.
    category: constraint
    applies_to: StaffAccount với isOwner = true
    trigger: PATCH /admin/accounts/{id} đổi vai trò hoặc khóa tài khoản chủ
    logic: >-
      IF tài khoản đích có isOwner = true THEN từ chối mọi đổi vai trò và mọi khóa, kể cả khi người thao tác chính là chủ.
      U2 không có thao tác xóa tài khoản; khóa là cách duy nhất để vô hiệu một tài khoản.
    violation: 403 FORBIDDEN
    source: AC1.5.4, FR1.2
  - id: BR11.4
    statement: Người thao tác không tự đổi vai trò hoặc tự khóa chính mình.
    category: constraint
    applies_to: StaffAccount
    trigger: PATCH /admin/accounts/{id} với id là tài khoản của người thao tác
    logic: IF id đích = tài khoản đang đăng nhập AND (có role hoặc status) THEN từ chối
    violation: 403 FORBIDDEN
    source: FR1.8 (cột SuperAdmin "mọi tài khoản trừ chính mình"), FR1.6
  - id: BR11.5
    statement: Quyền mới có hiệu lực ngay từ thao tác kế tiếp của người bị đổi.
    category: policy
    applies_to: StaffAccount.role, StaffSession
    trigger: đổi vai trò thành công
    logic: >-
      Vai trò được đọc lại ở mỗi yêu cầu (quy tắc đọc lại vai trò của U1), nên yêu cầu kế tiếp của người đó dùng vai trò mới.
      Kênh SSE đang mở thì khác: heartbeat của U1 hiện chỉ kiểm phiên còn hiệu lực và tài khoản còn active, chưa kiểm quyền theo vai trò.
      U2 yêu cầu Code Generation mở rộng heartbeat: mỗi lần kiểm, đọc lại vai trò và đóng kênh nếu vai trò hiện tại không còn nằm trong danh sách vai trò được mở kênh đó (cùng bảng x-roles dùng lúc mở). Đây là thay đổi lên code realtime của U1.
    violation: —
    source: FR1.7, AC1.1.5
  - id: BR11.6
    statement: Đặt lại mật khẩu trong phạm vi quyền, và thu hồi mọi phiên của tài khoản đó (Could, Q5 A).
    category: authorization
    applies_to: StaffAccount.passwordHash, StaffSession
    trigger: PATCH /admin/accounts/{id} có newPassword
    logic: >-
      IF người thao tác là SuperAdmin THEN được đặt lại cho mọi tài khoản trừ chính mình.
      IF người thao tác là Manager THEN chỉ cho Waiter và Kitchen.
      THEN kiểm mật khẩu mới theo BR11.9, băm bằng argon2id như lúc tạo tài khoản, và đặt revokedAt cho mọi StaffSession còn hiệu lực của tài khoản đích trong cùng giao dịch.
    violation: 403 FORBIDDEN; 400 VALIDATION_FAILED khi mật khẩu mới không đạt quy tắc
    source: FR1.8, AC1.5.5
  - id: BR11.7
    statement: Khóa và mở khóa tài khoản trong phạm vi quyền (Could, Q5 A).
    category: authorization
    applies_to: StaffAccount.status, StaffSession
    trigger: PATCH /admin/accounts/{id} có status
    logic: >-
      Cùng phạm vi với BR11.6 và cùng loại trừ chính mình (BR11.4) và tài khoản chủ (BR11.3).
      Khóa đặt status = locked và thu hồi mọi StaffSession còn hiệu lực trong cùng giao dịch; đăng nhập của tài khoản khóa trả WRONG_CREDENTIALS (quy tắc đăng nhập sai của U1).
      Mở khóa đặt status = active và không khôi phục phiên cũ.
    violation: 403 FORBIDDEN
    source: FR1.8, FR1.7, AC1.5.5
  - id: BR11.8
    statement: Màn A1 chỉ liệt kê tài khoản trong phạm vi người xem được quản lý, và không bao giờ trả mật khẩu hay băm.
    category: authorization
    applies_to: GET /admin/accounts
    trigger: mở A1
    logic: >-
      IF người xem là SuperAdmin THEN thấy mọi tài khoản. IF là Manager THEN thấy tài khoản Waiter và Kitchen.
      Phản hồi chỉ gồm staffAccountId, username, displayName, role, status, isOwner, createdAt.
    violation: —
    source: FR1.6, NFR6
  - id: BR11.9
    statement: Định dạng tên đăng nhập và mật khẩu.
    category: validation
    applies_to: StaffAccount.username, StaffAccount.passwordHash
    trigger: POST /admin/accounts; PATCH /admin/accounts/{id} có newPassword
    logic: >-
      Tên đăng nhập được cắt khoảng trắng và đổi sang chữ thường trước khi kiểm và lưu, giống cách đăng nhập chuẩn hóa tên (nên tên lưu luôn đăng nhập được);
      sau chuẩn hóa phải dài 3–40 ký tự, chỉ gồm chữ thường a-z, số, dấu chấm và gạch dưới (đúng ràng buộc của thực thể U1).
      Mật khẩu dài 8–128 ký tự, không cắt khoảng trắng, không có quy tắc thành phần ký tự. Tên hiển thị 1–60 ký tự sau khi cắt khoảng trắng.
    violation: 400 VALIDATION_FAILED kèm lỗi theo trường (username, password, displayName)
    source: FR1.6, NFR6
  - id: BR11.10
    statement: Hình dạng và kiểm tra của PATCH tài khoản.
    category: validation
    applies_to: PATCH /admin/accounts/{id}
    trigger: mỗi yêu cầu PATCH
    logic: >-
      Thân yêu cầu có đúng một trong ba trường role, status, newPassword; không có hoặc có nhiều hơn một thì từ chối.
      Mọi kiểm quyền và ràng buộc (BR11.1, BR11.3, BR11.4, BR11.6, BR11.7) đọc dữ liệu và ghi trong cùng một giao dịch ghi, để vai trò hay trạng thái của người đích không đổi giữa lúc kiểm và lúc ghi.
      Tài khoản đích không tồn tại hoặc ngoài phạm vi người thao tác được xem (BR11.8) thì trả 404, không lộ sự tồn tại.
    violation: 400 VALIDATION_FAILED (thân sai hình dạng); 404 NOT_FOUND
    source: FR1.6, FR1.7, NFR6

  # ---- BR12: Thông tin quán (ShopProfile, màn M8) ----
  - id: BR12.1
    statement: Kiểm định các trường thông tin quán.
    category: validation
    applies_to: ShopSettings
    trigger: PUT /admin/shop (thân JSON, không chứa logo)
    logic: >-
      PUT thay thế cả bốn trường name, phone, address, primaryColor: thân phải gửi đủ bốn trường; phone hoặc address là chuỗi rỗng thì xóa giá trị (lưu rỗng, ẩn dòng liên hệ ở C6).
      name bắt buộc, 1–80 ký tự sau khi cắt khoảng trắng; phone tùy chọn, tối đa 30 ký tự gồm chữ số, khoảng trắng và + - ( ); address tùy chọn, tối đa 200 ký tự;
      primaryColor đúng dạng #RRGGBB. Mỗi trường lỗi báo ngay dưới ô đó; các ô khác giữ nguyên giá trị người dùng đã nhập.
    violation: 400 VALIDATION_FAILED kèm danh sách lỗi theo từng trường; không lưu gì
    source: FR10.1, AC1.2.2
  - id: BR12.2
    statement: Logo chỉ nhận JPEG, PNG, WebP, SVG, tối đa 2 MB.
    category: validation
    applies_to: ShopSettings.logoPath, logoMime
    trigger: PUT /admin/shop/logo (route riêng, multipart/form-data với một phần tên logo)
    logic: >-
      Logo đi qua route riêng vì giới hạn thân 64 KB của ApiLayer (U1) không chứa nổi file 2 MB. Route này có giới hạn thân riêng là 2 MB + 64 KB cho phần bao multipart; mọi route khác giữ 64 KB.
      Giới hạn tầng máy chủ (maxRequestBodySize) nâng lên mức đó, còn kiểm 64 KB cho các route khác chuyển sang bước kiểm theo từng route của ApiLayer.
      Thân quá giới hạn của route logo, hoặc file logo > 2 MB (2.097.152 byte), đều trả cùng lỗi 400 trên trường logo, không phải 413, để khớp AC1.2.3.
      Xác định định dạng từ nội dung file, không tin tên file hay Content-Type: chữ ký đầu file cho JPEG, PNG, WebP; với SVG là văn bản UTF-8 mà sau BOM, khoảng trắng, khai báo XML, chú thích và DOCTYPE thì phần tử gốc là svg (chỉ đọc 4 KB đầu để tìm).
      IF định dạng không thuộc bốn loại THEN từ chối.
    violation: 400 VALIDATION_FAILED với trường logo ("Logo must be a JPEG, PNG, WebP or SVG image up to 2 MB"); lỗi hiện ngay dưới ô Upload; logo cũ và các trường khác không đổi
    source: FR10.1, AC1.2.3
  - id: BR12.3
    statement: Logo lưu thành file trên đĩa và phục vụ an toàn (Q1 A, Q2 A).
    category: policy
    applies_to: ShopSettings.logoPath, logoMime, logoVersion
    trigger: lưu logo mới, xóa logo, GET /uploads/{file}
    logic: >-
      Lưu file vào data/ với tên ngẫu nhiên do máy chủ sinh, ghi file xong mới cập nhật dòng ShopSettings, rồi xóa file cũ sau khi giao dịch thành công; tăng logoVersion.
      URL logo là "/uploads/{logoPath}?v={logoVersion}", đúng kiểu URL mà getShop của U1 đã dựng; U1 chưa có route phục vụ nên U2 thêm route công khai GET /uploads/{file}, chỉ nhận tên file khớp mẫu do máy chủ sinh (không có dấu chấm đôi hay dấu gạch chéo), và U3 dùng lại cho ảnh món.
      Route phục vụ kèm Content-Type từ logoMime, X-Content-Type-Options nosniff, Cache-Control cho phép lưu đệm lâu vì tên file đổi mỗi lần đổi logo.
      Với SVG thêm Content-Security-Policy "default-src 'none'; style-src 'unsafe-inline'; sandbox". Giao diện chỉ hiển thị logo qua thẻ ảnh (img), không chèn nội dung SVG vào trang.
    violation: lỗi ghi file thì 500 INTERNAL, dòng ShopSettings giữ nguyên
    source: FR10.1, FR10.2, NFR6
  - id: BR12.7
    statement: Bỏ logo.
    category: policy
    applies_to: ShopSettings.logoPath, logoMime, logoVersion
    trigger: DELETE /admin/shop/logo
    logic: >-
      Đặt logoPath và logoMime về rỗng, tăng logoVersion, rồi xóa file sau khi giao dịch thành công. Chưa có logo thì không báo lỗi (idempotent).
      Sau đó mọi màn hiện chữ cái đầu của tên quán (BR12.5).
    violation: 403 FORBIDDEN khi vai trò không đủ (BR12.6)
    source: FR10.1, FR10.3
  - id: BR12.4
    statement: Cảnh báo tương phản của màu chính (Q3 A).
    category: policy
    applies_to: ShopSettings.primaryColor
    trigger: chọn hoặc lưu màu chính ở M8
    logic: >-
      Tính tỷ lệ tương phản giữa màu chính và chữ trắng theo công thức độ sáng tương đối của WCAG.
      IF tỷ lệ < 4,5 THEN hiện cảnh báo ngay cạnh ô màu, nhưng vẫn cho lưu.
    violation: không có (chỉ cảnh báo)
    source: FR10.1, wireframe M8
  - id: BR12.5
    statement: Mặc định và dự phòng khi thiếu thông tin quán.
    category: policy
    applies_to: ShopSettings
    trigger: dựng bất kỳ màn nào của khách hoặc nhân viên
    logic: >-
      IF chưa cài tên THEN tên là "My Restaurant". IF không có logo THEN hiện chữ cái đầu của tên. IF phone rỗng THEN ẩn dòng liên hệ ở C6.
      Thay đổi có hiệu lực từ lần tải trang kế tiếp; không đẩy ngay vào các màn đang mở.
    violation: —
    source: FR10.2, FR10.3, AC1.2.1, AC1.2.2, AC1.2.4
  - id: BR12.6
    statement: Chỉ Manager và SuperAdmin sửa thông tin quán; ai cũng đọc được phần công khai.
    category: authorization
    applies_to: PUT /admin/shop, PUT và DELETE /admin/shop/logo, GET /shop
    trigger: mỗi yêu cầu
    logic: IF vai trò không thuộc [SuperAdmin, Manager] THEN từ chối mọi thao tác ghi; GET /shop và GET /uploads/{file} là công khai (contract-summary)
    violation: 403 FORBIDDEN
    source: FR10.1, FR1.4

  # ---- BR13: Bàn (FloorPlan, màn M7) ----
  - id: BR13.1
    statement: Tên bàn không trùng trong các bàn chưa lưu trữ.
    category: validation
    applies_to: DiningTable.name
    trigger: POST /admin/tables; PATCH /admin/tables/{id} đổi tên
    logic: >-
      Cắt khoảng trắng đầu cuối; name 1–20 ký tự; seats nếu có là số nguyên ≥ 1; area tùy chọn, tối đa 40 ký tự.
      Khóa so sánh nameKey = tên đã cắt khoảng trắng, chuẩn hóa Unicode NFC và đổi sang chữ thường theo tiếng Việt (để "Bàn 7" và "BÀN 7" là một). Việc kiểm và ghi nằm trong cùng giao dịch ghi.
      IF đã có bàn chưa lưu trữ cùng nameKey THEN từ chối.
      Tên của bàn đã lưu trữ được dùng lại.
      Chỉ mục duy nhất hiện có của U1 trên cột name phân biệt hoa thường; U2 thêm cột nameKey và thay chỉ mục bằng chỉ mục duy nhất trên nameKey cho bàn chưa lưu trữ (xem entities.md).
    violation: 409 TABLE_NAME_TAKEN "A table with this name already exists"
    source: FR2.1, AC1.3.1, AC1.3.2
  - id: BR13.2
    statement: Sửa bàn được phép mọi lúc, kể cả khi bàn có phiên mở (Q4 A).
    category: policy
    applies_to: DiningTable
    trigger: PATCH /admin/tables/{id}
    logic: >-
      Cho đổi tên, số ghế, khu vực bất cứ lúc nào, trừ bàn đã lưu trữ (không sửa được, trả 404).
      Mỗi phiên giữ tableNameSnapshot đã chụp lúc mở phiên (cột có sẵn của U1) và luôn hiển thị tên đó: đổi tên bàn không đổi tên trên phiên đang mở hay phiên đã đóng, chỉ các phiên mở sau đó dùng tên mới. Nhờ vậy lịch sử giữ đúng tên bàn như lúc đó (FR2.3) cả khi bàn bị đổi tên rồi lưu trữ.
      M1 và M7 hiển thị tên hiện tại của bàn ở danh sách bàn, còn tên trong chi tiết phiên là tên chụp.
      Việc này đòi hỏi sửa code đọc của U1: hàm dựng trạng thái nhân viên (staffState, packages/core/src/index.ts) hiện lấy tên bàn hiện tại và chỉ dùng tên chụp khi không tìm thấy bàn; U2 đổi thành luôn dùng tableNameSnapshot cho dòng phiên, và mọi nơi khác hiển thị tên bàn của một phiên (C6, M3) cũng dùng tên chụp.
    violation: —
    source: FR2.1
  - id: BR13.3
    statement: "Xóa bàn: chặn khi có phiên mở, lưu trữ khi có lịch sử, xóa thật khi chưa từng có phiên."
    category: constraint
    applies_to: DiningTable
    trigger: DELETE /admin/tables/{id}
    logic: >-
      IF openSessionCount > 0 THEN từ chối.
      ELSE IF hasSessionHistory THEN đặt archived = true (ẩn khỏi M1 và M7; phiên cũ vẫn truy cập được và hiện tên bàn).
      ELSE xóa hẳn dòng bàn. Việc kiểm phiên mở và thay đổi nằm trong cùng một giao dịch ghi.
    violation: 409 CONFLICT_IN_USE "Close all sessions on this table first"; bàn còn nguyên
    source: FR2.2, FR2.3, AC1.3.3, AC1.3.4
  - id: BR13.4
    statement: Bàn lưu trữ không mở phiên mới và không hiện ở M1, M7.
    category: constraint
    applies_to: DiningTable.archived
    trigger: GET /tables, GET /admin/tables, mở phiên mới
    logic: IF archived THEN bỏ khỏi danh sách và từ chối mở phiên mới trên bàn đó
    violation: 404 NOT_FOUND khi mở phiên trên bàn đã lưu trữ
    source: FR2.3, AC1.3.4
  - id: BR13.5
    statement: Bàn mới hiện ngay ở M7 và M1.
    category: policy
    applies_to: DiningTable
    trigger: tạo bàn thành công
    logic: >-
      Sau khi lưu, bàn có openSessionCount = 0 và xuất hiện ở M7 và M1 từ lần tải danh sách kế tiếp. U1 chưa có sự kiện thời gian thực cho thay đổi bàn (chỉ có session.opened), nên U2 không thêm sự kiện mới: M1 và M7 tải lại danh sách khi mở màn và sau thao tác của chính người dùng.
    violation: —
    source: FR2.1, AC1.3.1
  - id: BR13.6
    statement: Chỉ Manager và SuperAdmin quản lý bàn.
    category: authorization
    applies_to: POST/PATCH/DELETE /admin/tables
    trigger: mỗi yêu cầu
    logic: IF vai trò không thuộc [SuperAdmin, Manager] THEN từ chối
    violation: 403 FORBIDDEN
    source: FR2.1, FR1.4

  # ---- BR14: Hộp thoại "Session expired" (khung header, mọi màn nhân viên) ----
  - id: BR14.1
    statement: Phiên hết hạn khi đang nhập form thì hỏi đăng nhập lại và giữ nguyên form.
    category: policy
    applies_to: giao diện nhân viên
    trigger: một yêu cầu ghi nhận 401 SESSION_EXPIRED
    logic: >-
      Giao diện không chuyển trang. Hiện hộp thoại "Session expired — sign in again" có ô tên đăng nhập và mật khẩu.
      Đăng nhập thành công thì đóng hộp thoại, giữ nguyên trang và mọi giá trị đang nhập, và người dùng bấm lưu lại (không tự gửi lại thao tác cũ).
      IF đăng nhập bằng tài khoản khác với tài khoản cũ THEN tải lại trang theo vai trò mới và bỏ nội dung form.
    violation: —
    source: AC1.1.4, FR1.5
```

## Tóm tắt các quy tắc

| Nhóm | Quy tắc | Nội dung chính |
|---|---|---|
| A1 tài khoản | BR11.1–BR11.8 | phạm vi quyền, tên không trùng, bảo vệ chủ, đổi vai trò, đặt lại mật khẩu, khóa |
| M8 thông tin quán | BR12.1–BR12.6 | kiểm định trường, logo, lưu và phục vụ logo, cảnh báo tương phản, mặc định |
| M7 bàn | BR13.1–BR13.6 | tên không trùng, sửa mọi lúc, xóa hoặc lưu trữ, bàn lưu trữ |
| Khung header | BR14.1 | hộp thoại "Session expired" |
