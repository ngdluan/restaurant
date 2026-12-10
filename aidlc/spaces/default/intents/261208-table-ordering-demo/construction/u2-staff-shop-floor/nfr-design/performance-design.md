# Thiết kế hiệu năng — U2 `u2-staff-shop-floor`

Nguồn: `performance-requirements.md` của U2 (NFR2.5–NFR2.9) và nền của U1 (`construction/u1-walking-skeleton/nfr-design/performance-design.md`: NFR2.1, NFR2.2, NFR2.4, đo bằng nhật ký và `latency-report`). Các mục tiêu và cách đo của U1 áp dụng nguyên cho route U2; phần dưới là cách đạt các mục tiêu mới.

## 1. Route quản trị nhỏ (NFR2.5)

- Dữ liệu ít (≤ 50 tài khoản, ≤ 50 bàn, NFR8.5), một kết nối SQLite, truy vấn có khóa chính hoặc chỉ mục sẵn: không cần bộ nhớ đệm.
- `GET /admin/accounts` và `GET /admin/tables` trả toàn bộ, không phân trang. Danh sách bàn kèm `openSessionCount` đọc từ cột đã có của `DiningTable` (do TableSessions cập nhật), không đếm lại bằng truy vấn nhóm.
- Tạo tài khoản và đặt lại mật khẩu chịu chi phí argon2id; mục tiêu của chúng là NFR2.4 (≤ 1 giây), không phải 300 ms. Băm chạy ngoài giao dịch ghi (`reliability-design.md` mục 1) để không giữ khóa ghi của SQLite trong lúc băm, nên không chặn các thao tác của ca đang chạy.

## 2. Tải và phục vụ logo (NFR2.6, NFR2.7)

- **Tải lên:** `readLimited` đọc theo luồng đến tối đa 2 MB + 64 KB (`security-design.md` mục 1). Phần xử lý còn lại gồm đọc chữ ký đầu file, ghi file, một giao dịch ngắn: nhỏ so với ngân sách 2 giây. Không giải mã hay biến đổi ảnh.
- **Phục vụ:** `GET /uploads/{file}` trả file bằng `Bun.file`, hệ điều hành lo luồng và đệm; header `Cache-Control: public, max-age=31536000, immutable` làm trình duyệt chỉ tải một lần cho mỗi bản logo vì tên file đổi cùng `logoVersion`.
- `GET /uploads` không đi qua chuỗi xác thực và không đụng cơ sở dữ liệu, nên chi phí chỉ là thao tác file.

## 3. Theme không thêm vòng gọi mạng (NFR2.8)

- `GET /shop` là route công khai đã có từ U1 (tên, URL logo, màu chính, điện thoại, địa chỉ). Giao diện lấy nó trong bộ tải (loader) của route gốc của TanStack Start, cùng lượt dựng trang phía máy chủ, rồi áp màu chính thành biến CSS trên phần tử gốc (`--primary` và biến phái sinh) ngay trong HTML trả về; trình duyệt không phải gọi thêm để có màu.
- Trường hợp trang SPA điều hướng nội bộ (không tải lại): loader gốc dùng lại dữ liệu đã có, không gọi lại `GET /shop`. Sau khi Quản lý lưu M8, giao diện làm mới dữ liệu quán một lần (vô hiệu hóa loader gốc) để thấy màu mới ngay; các màn khác thấy ở lần tải trang kế tiếp (BR12.5).
- Test render xác nhận mỗi lần tải trang chỉ có một yêu cầu `GET /shop`.

## 4. Không làm hỏng mục tiêu của U1 (NFR2.9)

- Thay đổi `staffState` sang dùng `tableNameSnapshot` (BR13.2) bỏ bước tra tên bàn hiện tại cho mỗi dòng phiên, nên nhẹ hơn hoặc bằng cũ.
- Heartbeat có thêm một truy vấn mỗi 15 giây cho cả tập kết nối nhân viên (`reliability-design.md` mục 3): không theo từng kết nối.
- Sau khi áp dụng các thay đổi lên code U1, chạy lại `bun run verify` và `latency-report` của U1; nếu số đo xấu đi thì sửa trước khi đóng Unit.

## 5. Cách đo

Cùng cách của U1: một dòng nhật ký mỗi yêu cầu có `route` dạng mẫu và `durationMs` (NFR14.5); `scripts/latency-report.ts` tính p95 theo route. Các route mới xuất hiện ở báo cáo mà không phải sửa script.
