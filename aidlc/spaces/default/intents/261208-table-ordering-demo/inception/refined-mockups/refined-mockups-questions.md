# Kế hoạch thiết kế và câu hỏi — Refined Mockups

Đầu vào: `wireframes.md`, `user-flow.md` (Rough Mockups, đã duyệt), `stories.md` (27 story), `requirements.md`, `team-practices.md`, mockup tham khảo trong `docs/design/`.

## Kế hoạch đề xuất

- **Mockup:** nâng các khung ASCII của C1–C6, S1, M1–M8, W1, K1, A1 lên mức chi tiết:
  - ghi rõ component shadcn/ui cho từng vùng;
  - ghi khoảng cách, cỡ chữ và token màu;
  - gắn mã story và AC cho từng màn.
- **Đặc tả tương tác:** viết theo mẫu component-spec cho các component chính:
  - thẻ món;
  - giỏ chung;
  - thẻ đơn trên bảng bếp;
  - hộp thoại checkout;
  - màn QR;
  - dải "Reconnecting...".
- **Bản đồ design system:** gồm token (màu, chữ, bo góc, khoảng cách), ánh xạ sang shadcn/ui và Tailwind, và cách màu chính trong cài đặt quán (FR10.1) đổi theme.
- **Checklist trợ năng:** theo NFR10 ở mức cơ bản (bàn phím, vùng chạm 44 px, trạng thái không chỉ dùng màu), chưa cam kết WCAG AA.
- **Giữ nguyên, không hỏi lại:** màn hình, luồng, thiết bị (NFR11), mức trợ năng (NFR10), nhãn giao diện tiếng Anh.

## Q1. [Thiết kế] Phong cách hình ảnh và bộ token màu mặc định lấy từ đâu?

A. Lấy cảm hứng từ mockup trong `docs/design/`: chữ Lexend cho tiêu đề và Nunito Sans cho nội dung, màu chính xanh ngọc (teal), bo góc lớn. Màu chính đổi theo cài đặt quán; các màu khác suy ra từ màu chính
B. Giữ nguyên theme mặc định của shadcn/ui (xám trung tính, chữ hệ thống). Chỉ màu chính đổi theo cài đặt quán
C. Theme ấm kiểu quán ăn (nâu/cam), không theo mockup tham khảo. Màu chính vẫn đổi theo cài đặt quán
X. Other (please specify)

[Answer]: B. Giữ theme mặc định của shadcn/ui; chỉ màu chính đổi theo cài đặt quán

## Q2. [Thiết kế] Có cần giao diện tối (dark mode) không?

A. Chỉ màn bếp (K1) dùng nền tối cố định, để đọc rõ trên màn lớn và đỡ chói. Các màn khác dùng nền sáng
B. Mọi màn chỉ có nền sáng
C. Mọi màn có cả sáng và tối, theo cài đặt của thiết bị
X. Other (please specify)

[Answer]: X. vì shadcn rất linh động với darktheme/ligh theme. nên sau này sẽ rất dễ dàng để implement theme. trước mắt mvp triển khai giao diện theo theme của system. sau này admin có thể set theo theme của quán và sự kiên -> có thể thiết kế chờ đưa phần này vào backlog

## Q3. [Thiết kế] Trên bảng bếp (K1), bếp chuyển trạng thái từng món như thế nào? (Trạng thái tính theo từng món; thẻ nằm ở cột của món có trạng thái thấp nhất.)

A. Mỗi dòng món trên thẻ có nút bước kế tiếp riêng. Thẻ có thêm một nút "chuyển tất cả" cho các món đang cùng trạng thái. Lùi trạng thái và Remake nằm trong menu "..." của từng món
B. Chỉ có nút "chuyển tất cả" trên thẻ. Bấm vào thẻ thì mở bảng chi tiết để chuyển từng món, lùi trạng thái và Remake
C. Kéo thả thẻ hoặc món giữa các cột
X. Other (please specify)

[Answer]: X. kết hợp A + C

## Q4. [Thiết kế] Trên điện thoại của khách, nút tạo QR mời bạn cùng bàn (US2.3) đặt ở đâu?

A. Nút "Invite" trên thanh trên cùng, cạnh History. Bấm vào thì mở sheet có QR và thời gian còn lại
B. Trong một menu "..." trên thanh trên cùng (gồm Invite và thông tin phiên)
C. Ở cuối trang menu
X. Other (please specify)

[Answer]: B. Trong menu "..." trên thanh trên cùng

## Q5. [Thiết kế] Hiển thị tiền thế nào?

A. "85,000 ₫": dấu phẩy ngăn hàng nghìn, ký hiệu ₫ phía sau (giao diện tiếng Anh)
B. "85.000 ₫": kiểu Việt Nam, dấu chấm ngăn hàng nghìn
C. "85,000 VND", như wireframe
X. Other (please specify)

[Answer]: X. mặc định theo A sau này có thể setting lại

## Q6. [Thiết kế] Các mốc màn hình (breakpoint) nào?

A. 4 mốc:
   - dưới 768 px: 1 cột (điện thoại khách và phục vụ);
   - từ 768 px: 2 cột cho khách (tablet);
   - từ 1024 px: giao diện quản lý có menu bên trái;
   - từ 1280 px, màn ngang: bảng bếp 4 cột.
   Màn hẹp hơn mốc của vai trò vẫn dùng được, nhưng không tối ưu
B. 2 mốc: dưới 768 px là điện thoại, từ 768 px là màn rộng cho mọi vai trò
X. Other (please specify)

[Answer]: A. 4 mốc theo vai trò

## Q7. [Thiết kế] Báo kết quả thao tác (đã gửi đơn, lưu xong, lỗi) theo kiểu nào?

A. Thành công: toast ngắn ở góc màn, tự ẩn sau 3 giây. Lỗi: hiện ngay tại chỗ (dưới ô nhập, trong giỏ, trên thẻ), không tự ẩn. Thao tác không đảo ngược được (hủy món, checkout, đổi vai trò): hộp xác nhận
B. Mọi kết quả, kể cả lỗi, đều dùng toast
C. Mọi kết quả đều hiện tại chỗ, không dùng toast
X. Other (please specify)

[Answer]: A. Toast cho thành công, lỗi hiện tại chỗ, hộp xác nhận cho thao tác không đảo ngược được

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Phong cách (Q1):** theme mặc định của shadcn/ui (xám trung tính, chữ hệ thống). Chỉ màu chính đổi theo cài đặt quán (FR10.1).
- **Sáng/tối (Q2):**
  - MVP theo theme của hệ thống: thiết bị đang sáng thì app sáng, đang tối thì app tối, trên mọi màn kể cả bảng bếp.
  - Token màu được thiết kế cho cả hai theme.
  - Đề xuất backlog mới BL-12: quản lý chọn theme cho quán và theo sự kiện.
- **Bảng bếp K1 (Q3, A + C):**
  - Mỗi dòng món có nút bước kế tiếp; thẻ có nút "chuyển tất cả".
  - Có thể kéo thả thẻ (hoặc món) sang cột kế tiếp.
  - Lùi trạng thái và Remake nằm trong menu "..." của từng món.
  - Nút luôn có sẵn, làm đường thay thế cho kéo thả khi dùng bàn phím hoặc khi kéo khó.
  - Kéo thả chỉ cho đi tới đúng một bước, theo quy tắc ở FR5.
- **Mời bạn cùng bàn (Q4):** trong menu "..." trên thanh trên cùng của khách, gồm "Invite" (sheet có QR và thời gian còn lại) và thông tin phiên.
- **Tiền (Q5):**
  - Mặc định "85,000 ₫".
  - Định dạng tiền viết thành một hàm dùng chung, để sau này cài đặt lại được.
  - Đề xuất backlog mới BL-13: cài đặt định dạng tiền.
- **Breakpoint (Q6):**
  - dưới 768 px: 1 cột;
  - từ 768 px: khách 2 cột;
  - từ 1024 px: quản lý có menu trái;
  - từ 1280 px, màn ngang: bếp 4 cột.
- **Thông báo (Q7):**
  - Thành công: toast tự ẩn sau 3 giây.
  - Lỗi: hiện tại chỗ, không tự ẩn.
  - Hủy món, checkout, đổi vai trò, xóa: có hộp xác nhận.
- **Trợ năng:** theo NFR10 ở mức cơ bản. Đầu ra gồm `mockups.md`, `interaction-spec.md`, `design-system-mapping.md`, `accessibility-checklist.md`.

- Looks correct
- Request changes

[Answer]: Looks correct
