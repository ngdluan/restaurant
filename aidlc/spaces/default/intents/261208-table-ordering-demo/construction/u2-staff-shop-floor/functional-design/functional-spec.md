# Functional Spec — U2 `u2-staff-shop-floor`

Unit này quản trị nhân sự, thương hiệu quán và bàn: màn A1, M8, M7, hộp thoại "Session expired" và dòng liên hệ ở C6. Nó dựa trên nền của U1 (đăng nhập, phiên, ApiLayer, thực thể `StaffAccount`, `ShopSettings`, `DiningTable`).

**Story mà U2 hiện thực** (theo `unit-of-work-story-map.md`):
- US1.1 phần còn lại: AC1.1.4 (hộp thoại "Session expired") và AC1.1.5 (quyền mới có hiệu lực ngay); các AC còn lại của US1.1 do U1 đã làm;
- US1.2 Quản lý cài đặt thông tin quán (AC1.2.1–AC1.2.4);
- US1.3 Quản lý thiết lập bàn (AC1.3.1–AC1.3.4);
- US1.5 Cấp tài khoản cho nhân viên (AC1.5.1–AC1.5.5).

Nguồn các story là `stories.md`; thực thể ở `entities.md`, quy tắc ở `rules.md` cùng thư mục.

## 1. Luồng nghiệp vụ

### 1.1 Tạo tài khoản (A1, US1.5)

1. Người thao tác mở A1 và bấm "Add account". Giao diện chỉ đưa vào ô chọn vai trò những vai trò mà người đó được tạo (BR11.1).
2. Người thao tác nhập tên đăng nhập, tên hiển thị, vai trò, mật khẩu ban đầu và gửi `POST /admin/accounts`.
3. Máy chủ kiểm vai trò người gọi, phạm vi vai trò (BR11.1), định dạng và độ trùng của tên đăng nhập (BR11.2).
4. Thành công thì ghi `StaffAccount` ở trạng thái `active`, trả 201; dòng mới hiện ở danh sách A1.
5. Trùng tên thì trả 409 `USERNAME_TAKEN` và A1 hiện "This username is taken." ngay dưới ô tên đăng nhập, giữ các ô khác.
6. Người mới đăng nhập được và vào màn chính của vai trò (quy tắc màn chính theo vai trò của U1).

### 1.2 Đổi vai trò, khóa, đặt lại mật khẩu (A1, US1.5 và AC1.1.5)

1. Người thao tác chọn một dòng ở A1 rồi sửa; giao diện chỉ bật những thao tác thuộc phạm vi quyền của người đó. Giao diện chỉ là gợi ý, máy chủ kiểm lại.
2. Gửi `PATCH /admin/accounts/{id}` với một trong ba thay đổi: `role`, `status` hoặc `newPassword`.
3. Máy chủ kiểm theo thứ tự: phạm vi vai trò (BR11.1), tài khoản chủ (BR11.3), tự thao tác (BR11.4).
4. Đổi vai trò: ghi vai trò mới, có hiệu lực ở yêu cầu kế tiếp của người đó (BR11.5).
5. Khóa: ghi `status = locked` và thu hồi mọi phiên của tài khoản trong cùng giao dịch (BR11.7). Mở khóa: ghi `status = active`.
6. Đặt lại mật khẩu: ghi băm mới và thu hồi mọi phiên trong cùng giao dịch (BR11.6).
7. Thao tác bị từ chối trả 403 "You don't have access" và dữ liệu không đổi.

### 1.3 Lưu thông tin quán và logo (M8, US1.2)

1. Quản lý mở M8; form hiện giá trị hiện tại.
2. Quản lý sửa tên, điện thoại, địa chỉ, màu chính, và có thể chọn logo mới hoặc bỏ logo.
3. Khi đổi màu chính, giao diện tính ngay tỷ lệ tương phản với chữ trắng và hiện cảnh báo nếu dưới 4,5 (BR12.4); vẫn cho lưu.
4. Giao diện gửi hai yêu cầu riêng, vì logo lớn hơn giới hạn thân của các route thường:
   - `PUT /admin/shop` (JSON) thay thế cả bốn trường tên, điện thoại, địa chỉ, màu chính; điện thoại hoặc địa chỉ rỗng nghĩa là xóa giá trị (BR12.1);
   - nếu có chọn logo mới, `PUT /admin/shop/logo` (multipart, một phần tên `logo`); nếu bấm bỏ logo, `DELETE /admin/shop/logo` (BR12.7).
5. Lỗi trường văn bản trả 400 kèm lỗi theo trường. Lỗi logo (quá 2 MB hoặc sai định dạng) trả 400 trên trường `logo` và hiện dưới ô Upload; thân quá lớn không trả 413 mà trả cùng lỗi này (BR12.2). Mỗi yêu cầu lưu độc lập: lỗi logo không làm mất các trường văn bản đã lưu, và logo cũ không đổi.
6. Logo hợp lệ thì ghi file mới (tên ngẫu nhiên), cập nhật `ShopSettings` và tăng `logoVersion` trong một giao dịch, rồi xóa file cũ (BR12.3).
7. Từ lần tải trang kế tiếp, cả màn khách và màn nhân viên hiển thị tên, logo và màu mới (BR12.5). Màu chính được áp thành biến CSS của theme khi dựng trang, nên đổi màu chỉ cần tải lại trang; logo tải từ `/uploads/{file}?v={logoVersion}`.
8. Lần chạy đầu: chưa có cài đặt thì mọi màn hiện "My Restaurant" và chữ cái đầu làm logo (BR12.5). C6 ẩn dòng liên hệ khi điện thoại rỗng.

### 1.4 Quản lý bàn (M7, US1.3)

1. Quản lý mở M7: danh sách bàn chưa lưu trữ, mỗi bàn kèm số phiên đang mở.
2. Thêm bàn: nhập tên, số ghế, khu vực rồi `POST /admin/tables`. Trùng tên (so sánh không phân biệt hoa thường) trả 409 `TABLE_NAME_TAKEN` (BR13.1). Thành công thì bàn hiện ở M7 và M1.
3. Sửa bàn: `PATCH /admin/tables/{id}` đổi tên, số ghế, khu vực mọi lúc (BR13.2), trừ bàn đã lưu trữ. Phiên giữ tên bàn đã chụp lúc mở (`tableNameSnapshot`), nên đổi tên không làm lịch sử đổi theo.
4. Xóa bàn: `DELETE /admin/tables/{id}`.
   - Bàn còn phiên mở: 409 `CONFLICT_IN_USE`, giao diện hiện "Close all sessions on this table first" và bàn còn nguyên (BR13.3).
   - Bàn chưa từng có phiên: xóa thật, trả `deleted`.
   - Bàn đã có phiên đã đóng: lưu trữ, trả `archived`; bàn ẩn khỏi M1 và M7, các phiên cũ vẫn hiện đúng tên bàn.

### 1.5 Phiên hết hạn khi đang nhập form (khung header, US1.1)

1. Nhân viên đã đăng nhập hơn 12 giờ, đang nhập dở một form và bấm lưu.
2. Máy chủ trả 401 `SESSION_EXPIRED` (quy tắc hết hạn phiên 12 giờ của U1).
3. Giao diện không chuyển trang: hiện hộp thoại "Session expired — sign in again" có ô tên đăng nhập và mật khẩu (BR14.1).
4. Đăng nhập thành công bằng cùng tài khoản: hộp thoại đóng, người dùng vẫn ở đúng trang với nội dung form còn nguyên và bấm lưu lại.
5. Đăng nhập bằng tài khoản khác: tải lại theo vai trò mới và bỏ nội dung form.
6. Đăng nhập sai thì hộp thoại hiện "Wrong username or password" và vẫn mở.

## 2. Máy trạng thái

### 2.1 Tài khoản nhân viên

```mermaid
stateDiagram-v2
    [*] --> active: tạo tài khoản
    active --> locked: khóa
    locked --> active: mở khóa
    active --> active: đổi vai trò hoặc đặt lại mật khẩu
```

Chủ (`isOwner`) luôn ở `active` (BR11.3). Khóa thu hồi mọi phiên đăng nhập; mở khóa không khôi phục chúng.

### 2.2 Bàn

```mermaid
stateDiagram-v2
    [*] --> inUse: tạo bàn
    inUse --> inUse: sửa
    inUse --> archived: xóa khi có lịch sử phiên và không còn phiên mở
    inUse --> deleted: xóa khi chưa từng có phiên
    archived --> [*]
    deleted --> [*]
```

`inUse` là bàn chưa lưu trữ. Bàn `archived` không quay lại; muốn dùng lại tên, tạo bàn mới (BR13.1, BR13.4).

### 2.3 Logo

```mermaid
stateDiagram-v2
    [*] --> noLogo
    noLogo --> hasLogo: lưu logo hợp lệ
    hasLogo --> hasLogo: thay logo, tăng logoVersion
    hasLogo --> noLogo: bỏ logo
```

Khi `noLogo`, giao diện hiện chữ cái đầu của tên quán (BR12.5).

## 3. Quan hệ thực thể (dẫn xuất từ `entities.md`)

```mermaid
erDiagram
    StaffAccount ||--o{ StaffSession : has
    DiningTable ||--o{ TableSession : hosts
    ShopSettings {
        string name
        string logoPath
        string logoMime
        int logoVersion
        string primaryColor
    }
```

`TableSession` thuộc U1; U2 chỉ đọc nó để quyết định xóa hay lưu trữ bàn.

## 4. Tóm tắt quy tắc (dẫn xuất từ `rules.md`)

| Nhóm | Quy tắc | Ý chính |
|---|---|---|
| A1 | BR11.1–BR11.10 | phạm vi quyền, tên không trùng, chủ được bảo vệ, không tự thao tác, thu hồi phiên khi khóa hoặc đặt lại mật khẩu, định dạng tên và mật khẩu, hình dạng PATCH |
| M8 | BR12.1–BR12.7 | kiểm định trường, logo ≤ 2 MB bốn định dạng, lưu file và phục vụ an toàn, cảnh báo tương phản, mặc định |
| M7 | BR13.1–BR13.6 | tên không trùng, sửa mọi lúc, xóa hoặc lưu trữ, bàn lưu trữ ẩn |
| Header | BR14.1 | hộp thoại phiên hết hạn |

## 5. Điểm tích hợp và thay đổi contract

U2 dùng các route sẵn có trong `contract-summary.md`: `GET/POST /admin/accounts`, `PATCH /admin/accounts/{id}`, `PUT /admin/shop`, `POST /admin/tables`, `PATCH` và `DELETE /admin/tables/{id}`. Cần các bổ sung sau, ghi trong `memory.md`:

- `PATCH /admin/accounts/{id}` nhận đúng một trong `role`, `status`, `newPassword` (contract chỉ nói "đổi vai trò, khóa"); lỗi: 400, 403, 404 (BR11.10);
- `PUT /admin/shop` đổi thành JSON thay thế bốn trường văn bản (contract ghi multipart); thêm `PUT /admin/shop/logo` (multipart, giới hạn thân 2 MB + 64 KB) và `DELETE /admin/shop/logo`;
- `GET /shop` giữ URL logo dạng `/uploads/{logoPath}?v={logoVersion}`; thêm route công khai `GET /uploads/{file}`;
- `GET /admin/tables` để M7 đọc danh sách kèm số phiên đang mở (contract có `GET /tables` cho M1 nhưng chưa có bản cho quản trị);
- mã lỗi `TABLE_NAME_TAKEN`; thông điệp `USERNAME_TAKEN` theo AC1.5.3 là "This username is taken.";
- ApiLayer của U1: giới hạn thân 64 KB chuyển từ cấu hình toàn máy chủ sang giới hạn theo từng route, với route logo là ngoại lệ (BR12.2);
- Heartbeat SSE của U1 kiểm thêm quyền theo vai trò (BR11.5).

Không thêm sự kiện thời gian thực nào: U1 không có sự kiện cho thay đổi bàn hay tài khoản, nên M1, M7 và A1 tải lại danh sách khi mở màn và sau thao tác của chính người dùng (BR13.5). Lệnh local đặt lại mật khẩu (FR15.3) đã do U1 làm xong và U2 không đụng tới.

## 6. Giao diện (tóm tắt)

- **A1:** bảng tài khoản trong phạm vi người xem, nút "Add account", thao tác trên từng dòng; dùng các thành phần form và hộp thoại của `packages/ui`.
- **M8:** form tên, điện thoại, địa chỉ, màu chính (kèm cảnh báo tương phản), vùng Upload logo với lỗi dưới ô.
- **M7:** bảng bàn kèm số phiên đang mở, thêm, sửa, xóa.
- Mọi phần tử tương tác có `data-testid` và vùng chạm ≥ 44 px (NFR9, NFR10).
