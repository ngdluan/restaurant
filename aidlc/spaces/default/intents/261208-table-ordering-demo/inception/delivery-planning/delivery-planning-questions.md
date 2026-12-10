# Kế hoạch giao và câu hỏi — Delivery Planning

Đầu vào:
- `unit-of-work.md`, `unit-of-work-dependency.md`, `unit-of-work-story-map.md`: 8 Unit, U1 là lát cắt đầu-cuối;
- `contract-summary.md`: 15 hợp đồng, câu hỏi mở về spike S2, S3, S4 và việc sửa theo ADR-003;
- `requirements.md`: NFR16 (spike S1–S4 trước lát cắt), thời hạn dưới 2 tuần;
- `team-practices.md` và `team.md`: một người cùng trợ lý AI, commit thẳng vào nhánh `claude`, walking skeleton bật, test-after.

Trong file này, **Bolt** là một lượt xây một phần việc, kết thúc bằng thứ chạy được và xem được.

## Những điều đã cố định, không hỏi lại

- **Spike trước:** bốn spike S1–S4 (NFR16) chạy trước mọi Bolt và có kết quả đạt hoặc không đạt.
- **U1 làm đầu tiên:** U1 là lát cắt đầu-cuối mỏng nhất chạy trọn luồng (walking skeleton). U1 phải chạy được và được bạn xác nhận trước khi làm Unit khác. Đây là thực hành đã chốt ở `team.md`.
- **Chỉ đi theo thứ tự cho phép:** thứ tự các Unit sau U1 phải theo đồ thị phụ thuộc; ví dụ U5 phải sau U3 và U4.
- **Không chấm điểm WSJF:** không dùng mô hình chấm điểm chính thức kiểu WSJF (giá trị và độ gấp chia cho độ lớn), vì chỉ có 8 Unit và một người làm; thứ tự được giải thích bằng lời.
- **Người xây:** mọi Bolt do trợ lý AI (`aidlc-developer-agent`) xây, bạn duyệt. Không có team formation trong phạm vi `mvp`.
- **Backlog:** BL-12 (theme theo quán và sự kiện) và BL-13 (cấu hình định dạng tiền) nằm ngoài lần giao này.

## Q1. [Thứ tự] Sau U1, làm các Unit theo thứ tự nào?

A. **Ca phục vụ đầy đủ trước:**
   1. U3 menu;
   2. U4 phiên và giỏ;
   3. U5 bếp và phục vụ (có đặt hộ);
   4. U6 checkout đầy đủ;
   5. U2 tài khoản, cài đặt quán, bàn;
   6. U7 gợi ý;
   7. U8 AI.

   Lần giao đầu (hai phiên 1-A và 1-B, QR, phục vụ đặt hộ, bếp cập nhật, checkout) xong sớm nhất. Cài đặt quán dùng dữ liệu mẫu cho tới U2.
B. **U2 ngay sau U1:**
   1. U2;
   2. U3;
   3. U4;
   4. U5;
   5. U6;
   6. U7;
   7. U8.

   Tên quán, logo và tài khoản cấu hình được từ sớm; ca phục vụ đầy đủ xong muộn hơn một Unit.
C. **AI sớm:**
   1. U3;
   2. U8;
   3. U4;
   4. U5;
   5. U6;
   6. U2;
   7. U7.

   Phần AI có rủi ro kỹ thuật cao nhất (ADK trên Bun) được làm sớm, nhưng ca phục vụ đầy đủ xong muộn.
X. Other (please specify)

[Answer]: A. Ca phục vụ trước

## Q2. [Kích thước] Một Bolt lớn cỡ nào?

A. **Mỗi Unit một Bolt, riêng U1 chia 4 Bolt** có demo riêng:
   1. nền tảng: monorepo, DB, ApiLayer, đăng nhập;
   2. phiên, QR và menu khách;
   3. giỏ, gửi đơn, K1 và SSE;
   4. hủy món New và checkout.

   Bạn chỉ xác nhận lát cắt một lần, sau Bolt 4.
B. **Mỗi Unit một Bolt, kể cả U1**
C. **Lát mỏng cắt ngang nhiều Unit** (ví dụ "hủy món" gồm phần của U1, U4, U5 trong một Bolt)
X. Other (please specify)

[Answer]: A. Mỗi Unit 1 Bolt, U1 chia 4

## Q3. [Cách chạy] Construction chạy tuần tự hay song song?

A. **Từng Unit một, tuần tự:** mỗi Unit đi hết các bước thiết kế và viết mã rồi mới sang Unit sau. Hợp với một người duyệt.
B. **Song song theo bước:** làm một bước thiết kế cho nhiều Unit cùng lúc, rồi viết mã song song cho các Unit không phụ thuộc nhau, ví dụ U2, U3, U4. Nhanh hơn, nhưng bạn duyệt nhiều thứ cùng lúc và dễ xung đột mã.
X. Other (please specify)

[Answer]: A. Tuần tự

## Q4. [Phụ thuộc ngoài] Những thứ bên ngoài sau đã sẵn sàng chưa?

Chọn mọi mục đã có:
A. Khóa API DeepSeek và Google AI Studio (cần từ spike S2, S3 và cho U8)
B. Cloudflare tunnel trỏ tới máy của bạn, có HTTPS (cần từ spike S4 và cho U1)
C. Điện thoại iPhone (iOS 17+) và Android (13+) để chạy thử (NFR11)
D. Chưa có mục nào; tôi sẽ chuẩn bị trong lúc làm spike
X. Other (please specify)

[Answer]: A. Khóa API AI, C. Điện thoại thật, D. Chưa có mục nào

## Q4.1. [Phụ thuộc ngoài, câu hỏi làm rõ] Câu Q4 chọn cả A, C và D ("chưa có mục nào"). Nghĩa là thế nào?

A. **Đã có khóa API AI và điện thoại; chưa có Cloudflare tunnel**, sẽ chuẩn bị tunnel trong lúc làm spike S4
B. **Chưa có gì cả:** khóa API AI và điện thoại sẽ chuẩn bị sau, cùng với tunnel
X. Other (please specify)

[Answer]: A. Có khóa + điện thoại

## Consolidated Summary Confirmation

**Thứ tự giao (Q1 A, Q2 A):**

| # | Bolt | Unit | Demo khi xong |
|---|---|---|---|
| 0 | Spike S1–S4 | — | Bốn kết quả đạt hoặc không đạt, kèm phương án dự phòng (NFR16) |
| 1 | U1-a Nền tảng | U1 | Monorepo, DB, ApiLayer; đăng nhập vào đúng màn theo vai trò |
| 2 | U1-b Phiên và QR | U1 | Mở phiên 1-A, 1-B; quét QR trên điện thoại, "Start ordering", thấy menu |
| 3 | U1-c Đặt món và bếp | U1 | Giỏ chung trên hai điện thoại, gửi đơn, K1 nhận và đổi trạng thái qua SSE, nối lại không mất đơn |
| 4 | U1-d Hủy và checkout | U1 | Hủy món New, checkout 1-A, điện thoại 1-A bị chặn, 1-B vẫn đặt được. **Bạn xác nhận lát cắt** |
| 5 | U3 Menu | U3 | Quản lý menu, ảnh, giảm giá, nguyên liệu |
| 6 | U4 Phiên và giỏ | U4 | QR mời, giỏ có version, yêu cầu hủy, màn rộng, tìm món |
| 7 | U5 Bếp và phục vụ | U5 | Lùi, Remake, duyệt hủy, kéo thả, W1, đặt hộ |
| 8 | U6 Checkout đầy đủ | U6 | Take away, Cancel, Wait. **Đủ ca phục vụ của lần giao đầu** |
| 9 | U2 Tài khoản, quán, bàn | U2 | Cấu hình tên, logo, màu quán; tài khoản; bàn |
| 10 | U7 Gợi ý | U7 | Most Ordered, Often ordered together |
| 11 | U8 AI | U8 | Trợ lý AI trên C5; AI điền form món (Could) |

- Từ Bolt 1 đến 8, tên quán và logo lấy từ dữ liệu mẫu; cấu hình được từ Bolt 9.
- Trước khi thiết kế U4 và U5: sửa `requirements.md` và `stories.md` theo ADR-003.

**Cách chạy (Q3 A).** Từng Unit một, tuần tự: mỗi Unit đi hết thiết kế và viết mã rồi mới sang Unit sau. Mọi Bolt do trợ lý AI xây, bạn duyệt.

**Phụ thuộc ngoài (Q4, Q4.1):**
- Đã có: khóa API DeepSeek và Google AI Studio; iPhone và điện thoại Android.
- Chưa có: Cloudflare tunnel. Bạn chuẩn bị trong spike S4. Nếu chưa xong thì Bolt 2 thử QR trong mạng LAN trước, nhưng lát cắt U1 chỉ được xác nhận khi chạy qua tunnel.

- Looks correct
- Request changes

[Answer]: Looks correct
