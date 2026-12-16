# Requirements

## Intent analysis

Quản lý muốn (1) ở màn Tables, nút QR của một phiên và nút "Open session" hiện QR ngay trong popup thay vì chuyển sang trang khác, kèm ba thứ: QR, link, mã ngắn 4-6 ký tự; (2) trang chủ hiện đại hơn, dạng hai tab: một tab nhập mã ngắn (khách), một tab đăng nhập nhân viên.

## Functional requirements

### FR1. Popup mời ở màn Tables
- FR1.1 Nút "QR" của một phiên mở popup mời trên màn Tables, không điều hướng.
- FR1.2 Nút "Open session" tạo phiên rồi mở cùng popup đó, vẫn ở màn Tables.
- FR1.3 Popup hiện ba thứ: ảnh QR, link tham gia (kèm nút sao chép), mã ngắn.
- FR1.4 Popup hiện đếm ngược 15 phút, trạng thái "Expired" và nút "New code" tạo mã mới (QR, link, mã ngắn mới cùng lúc).
- FR1.5 Popup đóng được bằng nút Close và phím Escape; danh sách bàn tải lại theo thời gian thực khi đóng.
- FR1.6 Popup dùng lại `InviteQrDialog`/`InviteView` đã có (cũng đang dùng ở W1); không lặp code.
- FR1.7 Trang M2 (`/m2/$sessionId`) bị bỏ; không còn liên kết nào trỏ tới nó.

### FR2. Mã ngắn
- FR2.1 Mỗi lần tạo mã mời (mở phiên, "New code") sinh thêm một mã ngắn 6 ký tự chữ hoa/số, bỏ 0/O/1/I/L.
- FR2.2 Mã ngắn là tên khác của cùng một mã mời: một lần dùng, 15 phút, mất hiệu lực khi phiên đóng hoặc mã bị vô hiệu.
- FR2.3 Mã ngắn không trùng với mã ngắn khác trong cơ sở dữ liệu (sinh lại khi trùng).
- FR2.4 Nhập mã ngắn không phân biệt hoa thường, bỏ khoảng trắng và dấu gạch.
- FR2.5 Mã ngắn dùng được ở `GET/POST /join/{code}` giống mã dài; API trả thêm `shortCode` khi tạo mã.

### FR3. Trang chủ dạng tab
- FR3.1 Trang `/` có hai tab: "Enter code" (mặc định) và "Staff login".
- FR3.2 Tab "Enter code": ô nhập mã ngắn và nút "Continue"; mã hợp lệ chuyển tới `/join/{code}`; mã sai báo lỗi tại chỗ.
- FR3.3 Tab "Staff login": form username/password hiện có, giữ nguyên hành vi và các `data-testid` `login-*`.
- FR3.4 Giao diện hiện đại: nền gradient nhẹ, thẻ bo góc có bóng, logo/tên quán, bố cục một cột cho điện thoại, hợp với phong cách của ứng dụng.
- FR3.5 Tab điều khiển được bằng bàn phím (mũi tên, Home, End) theo `components/tabs.tsx`.

## Non-functional requirements
- NFR1 Chống dò mã ngắn: tối đa 30 lần tra mã ngắn mỗi phút trên toàn server (HTTP 429 khi vượt), cộng với mã dùng một lần sống 15 phút.
- NFR2 Chỉ băm SHA-256 của mã dài được lưu như hiện nay; mã ngắn lưu dạng thô vì ngắn và hết hạn nhanh, có chỉ mục duy nhất.
- NFR3 Chạy được trên điện thoại (>= 360 px) và máy tính; mục chạm >= 44 px.
- NFR4 Truy cập: nhãn cho mọi ô nhập, tab đúng mẫu WAI-ARIA, popup có tiêu đề và nhận Escape.
- NFR5 Cổng chất lượng: lint, typecheck và test xanh trước khi commit.

## Constraints
- Bun, TypeScript strict, Biome; giữ các `data-testid` hiện có (`m1-*`, `w1-invite-*`, `c7-*`, `login-*`).
- Thay đổi schema phải có migration Drizzle mới; sao lưu SQLite trước khi chạy (quy trình của nhóm).
- Chuỗi giao diện bằng tiếng Anh.

## Assumptions
- Mã ngắn lưu dạng thô để hiện lại sau khi nạp lại trang không cần: mã chỉ hiện ngay khi vừa tạo và được giữ trong sessionStorage cùng link (lý do: DB chỉ băm mã dài).
- Quyền tạo mã không đổi (Manager/SuperAdmin ở M1, Waiter/khách ở W1/C7).

## Out of scope
- Đổi thời hạn mã, in mã, mã nhiều lần dùng, đăng ký/quên mật khẩu, thay đổi luồng khách sau khi vào phiên.

## Open questions
None.
