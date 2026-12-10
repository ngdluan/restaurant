# Thành phần logic — U2 `u2-staff-shop-floor`

Nguồn: danh mục khối trong `components.md`, `functional-spec.md` và `tech-stack-decisions.md` của U2, các route mới trong `contract-summary.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, các tệp thiết kế cùng thư mục và `logical-components.md` của U1. U2 không thêm tiến trình hay dịch vụ; nó thêm chức năng vào các thành phần của U1 và vài đơn vị nhỏ bên trong.

## Thành phần U2 thêm hoặc đổi

| Thành phần | Ở đâu | Mẫu NFR áp dụng | Miền lỗi |
|---|---|---|---|
| Tầng giới hạn thân theo route (`BODY_LIMITS`, `readLimited`) | `@app/contracts` (bảng) và `apps/server/src/api/` (đọc) | Giới hạn thân 64 KB mặc định, ngoại lệ route logo; trần 4 MB ở `Bun.serve` (`security-design.md` mục 1) | Một yêu cầu quá lớn bị từ chối, không ảnh hưởng yêu cầu khác |
| StaffAccess quản trị (`assertCanManage`, tạo, `PATCH`) | `packages/core/src/staff-access/` | Kiểm quyền và ràng buộc trong `writeTx`, thu hồi phiên trong cùng giao dịch | Lỗi một thao tác hoàn tác thao tác đó |
| ShopProfile ghi (sửa quán, logo) và `sniffImage` | `packages/core/src/shop-profile/` | Kiểm tra nội dung file, ghi file rồi giao dịch, dọn sau commit | Lỗi giữa chừng giữ logo cũ |
| FloorPlan ghi (tạo, sửa, xóa hoặc lưu trữ) và `normalizeTableName` | `packages/core/src/floor-plan/` | `nameKey` duy nhất, quyết định xóa hay lưu trữ trong một giao dịch | Như trên |
| Route `GET /uploads/:file` | `apps/server/src/` | Mẫu tên chặt, header an toàn, lưu đệm lâu | Lỗi một file trả 404, không ảnh hưởng route khác |
| Sự kiện `AccountAccessChanged` (core phát, Realtime xử lý) và kiểm lại ở heartbeat (server) | `apps/server/src/realtime/` | Đóng kênh khi mất quyền, một truy vấn mỗi nhịp | Chỉ ảnh hưởng kênh của tài khoản liên quan |
| `purgeOrphanLogos` và kiểm file logo thiếu | khởi động máy chủ (`apps/server/src/server.ts`) | Dọn file mồ côi theo tiền tố `logo-` | Lỗi dọn chỉ ghi cảnh báo |
| `scripts/db-migrate.ts` (kiểm trùng `nameKey`, chuẩn hóa sau) | `scripts/` | Dừng trước khi sửa gì nếu trùng; sao lưu `VACUUM INTO` có từ trước | Dừng trước khi áp dụng migration thì cơ sở dữ liệu nguyên vẹn; `ensureTableKeys` thất bại thì giữ khóa gần đúng, máy chủ từ chối khởi động, và bước này chạy lại ở mỗi lần `db:migrate` và khởi động cho tới khi sửa xong |
| Hàm `contrastRatio` và các form A1, M7, M8 | `packages/ui` và `apps/web` | Tính ở giao diện, lỗi theo trường, `data-testid` | Lỗi giao diện không ảnh hưởng máy chủ |

## Tài nguyên dùng chung mới

- **`data/uploads/`:** thư mục chứa file logo (và ảnh món của U3). Quy ước tên theo tiền tố (`logo-` cho U2) để việc dọn của mỗi khối không chạm file của khối khác. Không nằm trong `VACUUM INTO`; sao chép tay khi sao lưu.
- **`BODY_LIMITS`:** bảng dùng chung giữa ApiLayer và test; thêm route lớn khác (U3 tải ảnh món) là thêm một dòng ở đây.
- **`CHANNEL_ROLES`:** bảng vai trò được mở từng loại kênh SSE, dùng chung giữa lúc mở kênh và lúc kiểm lại ở heartbeat.

## Thiết kế giao diện, nền tảng và thời gian (NFR9.2, NFR10.2, NFR11.2, NFR13.2)

- **NFR9.2:** A1, M7, M8 dùng bố cục một cột co giãn của `packages/ui` (bảng chuyển thành thẻ xếp dọc dưới 640 px), nút và hàng thao tác cao ≥ 44 px dùng chung lớp kích thước của U1; không có vùng cuộn ngang.
- **NFR10.2:** các ô nhập dùng một thành phần `Field` chung (`label` gắn `htmlFor`, thông báo lỗi trong phần tử `aria-describedby` ngay dưới ô, cảnh báo tương phản có biểu tượng và chữ). Mỗi ô và lỗi có `data-testid`.
- **NFR11.2:** việc chọn logo dùng `<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml">` gốc; không thư viện kéo thả. Xem trước dùng `URL.createObjectURL` trong thẻ `<img>`.
- **NFR13.2:** thời điểm lưu và `createdAt` lấy từ `clock.ts` của U1; U2 không đụng tiền.

## Phạm vi ảnh hưởng

- Lỗi trong các thao tác quản trị của U2 không làm dừng ca phục vụ; chỉ ảnh hưởng chính thao tác đó.
- Các thay đổi lên code U1 (giới hạn thân theo route, heartbeat kiểm vai trò, `staffState` dùng tên chụp, chỉ mục tên bàn) là chỗ duy nhất U2 có thể gây hồi quy cho U1; chúng được che bởi `bun run verify` và e2e lát cắt của U1, phải xanh sau thay đổi.
