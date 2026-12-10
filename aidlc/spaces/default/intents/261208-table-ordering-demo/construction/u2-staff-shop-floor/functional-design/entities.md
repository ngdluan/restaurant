# Entities — U2 `u2-staff-shop-floor`

U2 không tạo bảng mới. Các thực thể `StaffAccount`, `StaffSession`, `ShopSettings` và `DiningTable` đã do U1 tạo (xem `construction/u1-walking-skeleton/functional-design/entities.md`); U2 chỉ thêm thao tác ghi lên chúng và **hai cột mới** cho `ShopSettings`. Chủ sở hữu của từng thực thể (StaffAccess, ShopProfile, FloorPlan) theo `components.md`. Phạm vi U2 lấy từ `unit-of-work.md` và `requirements.md` (FR1.2, FR1.6, FR1.7, FR1.8, FR2.1–FR2.3, FR10.1–FR10.3); các câu trả lời Q1–Q5 nằm ở `functional-design-questions.md`.

```yaml
entities:
  - name: ShopSettings
    owner: ShopProfile
    description: Thông tin quán. U1 tạo bản ghi mẫu và chỉ đọc; U2 cho sửa. Thêm hai cột để phục vụ logo lưu trên đĩa (Q1 A).
    attributes:
      - { name: logoMime, type: enum, required: false, allowed: [image/jpeg, image/png, image/webp, image/svg+xml], constraints: "xác định từ nội dung file, không tin tên file hay Content-Type người dùng gửi" }
      - { name: logoVersion, type: integer, required: true, default: 0, min: 0, constraints: "tăng 1 mỗi lần đổi hoặc xóa logo; đưa vào URL logo để trình duyệt tải bản mới" }
    constraints:
      - "logoPath, logoMime cùng có giá trị hoặc cùng rỗng"
      - "logoPath là tên file ngẫu nhiên do máy chủ sinh, nằm trong thư mục data/; không bao giờ lấy từ tên file người dùng"
    relationships: []

  - name: StaffAccount
    owner: StaffAccess
    description: Không đổi cấu trúc. U2 thêm thao tác tạo tài khoản, đổi vai trò, khóa, mở khóa và đặt lại mật khẩu trên bản ghi có sẵn.
    attributes: []
    constraints:
      - "Tài khoản isOwner = true không đổi vai trò, không bị khóa (BR11.3)"
      - "Đổi vai trò, khóa hoặc đặt lại mật khẩu của một tài khoản thu hồi các StaffSession còn hiệu lực của nó khi cần (BR11.5, BR11.6, BR11.7)"
    relationships: []

  - name: DiningTable
    owner: FloorPlan
    description: U2 thêm thao tác tạo, sửa, xóa hoặc lưu trữ, và một cột mới nameKey cùng chỉ mục duy nhất thay chỉ mục cũ. openSessionCount và hasSessionHistory do TableSessions cập nhật ở U1.
    attributes:
      - { name: nameKey, type: string, required: true, constraints: "dẫn xuất từ name: cắt khoảng trắng, chuẩn hóa NFC, chữ thường theo tiếng Việt; máy chủ tự tính ở mỗi lần tạo hoặc đổi tên, không nhận từ người dùng" }
    constraints:
      - "nameKey duy nhất trong các bàn chưa lưu trữ (BR13.1); thay chỉ mục duy nhất trên name của U1, vì chỉ mục đó phân biệt hoa thường"
      - "Migration của U2 điền nameKey cho các bàn đã có và tạo chỉ mục mới; nếu hai bàn chưa lưu trữ trùng nameKey thì migration dừng và báo tên trùng, không tự đổi tên"
    relationships: []
```

## Tóm tắt

- **Thêm mới:** `ShopSettings.logoMime`, `ShopSettings.logoVersion`, `DiningTable.nameKey`.
- **Đổi chỉ mục:** chỉ mục duy nhất `dining_table_active_name` (trên `name`) được thay bằng chỉ mục duy nhất trên `nameKey` cho bàn chưa lưu trữ.
- **Không đổi cấu trúc:** `StaffAccount`, `StaffSession`.
- **Logo:** lưu file trên đĩa, URL dạng `/uploads/{logoPath}?v={logoVersion}` (Q1 A, và khớp `getShop` của U1).
- **Nguồn các thuộc tính mới:** FR10.1 (định dạng), Q1 (lưu file trên đĩa), FR2.1 (tên bàn không trùng) và nhận xét review về tên có dấu.
- Migration của U2: thêm hai cột `ShopSettings` với giá trị mặc định, thêm cột `nameKey` và điền cho bàn hiện có (BR13.1). `TableSession.tableNameSnapshot` đã có từ U1 và không đổi.
