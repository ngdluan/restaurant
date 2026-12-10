# Kế hoạch story và câu hỏi — User Stories

Đầu vào: `requirements.md` (FR1–FR15, NFR1–NFR16, bảng phân quyền, lát cắt đầu-cuối tối thiểu), `team-practices.md`, `wireframes.md`, `user-flow.md`.

## Kế hoạch đề xuất

- **Persona:** 5 persona theo vai trò.
  - Khách tại bàn (điện thoại, không tài khoản)
  - Phục vụ
  - Bếp
  - Quản lý
  - Super admin
- **Định dạng story:** "As a [persona], I want [goal], so that [benefit]".
  - Tiêu chí chấp nhận viết theo Given/When/Then.
  - Mã story `US{nhóm}.{số}`, mã tiêu chí `AC{nhóm}.{số}.{số}`.
  - Story đạt tiêu chí INVEST.
- **Mức ưu tiên:** MoSCoW cho từng story, lấy theo mức của FR trong `requirements.md`. Story nào thuộc lát cắt đầu-cuối thì đánh dấu "Skeleton".
- **Văn bản:** mô tả và tiêu chí viết bằng tiếng Việt. Nhãn giao diện (tên nút, thông báo) giữ tiếng Anh như trên màn hình.

Đã chốt ở các bước trước (không hỏi lại): phạm vi, quy tắc kinh doanh, phân quyền, màn hình.

## Q1. [Chủ sản phẩm] Chia story theo cách nào?

A. Theo luồng công việc của ca phục vụ (chuẩn bị quán → mở phiên → khách đặt món → bếp xử lý → phục vụ → checkout), cộng các nhóm quản trị (menu, bàn, tài khoản, cài đặt) và nhóm AI
B. Theo persona (mỗi nhóm là các story của một vai trò)
C. Theo khu vực chức năng, khớp với FR1–FR15
X. Other (please specify)

[Answer]: A. Theo luồng công việc của ca phục vụ, cộng các nhóm quản trị và nhóm AI

## Q2. [Chủ sản phẩm] Mỗi story nên lớn cỡ nào?

A. Nhỏ: mỗi story làm xong trong khoảng nửa ngày tới một ngày; một FR lớn có thể tách thành nhiều story (khoảng 40–50 story)
B. Vừa: mỗi story tương ứng gần một FR (khoảng 20–25 story)
C. Lớn: mỗi story là một tính năng hoàn chỉnh (khoảng 10–15 story)
X. Other (please specify)

[Answer]: B. Vừa: mỗi story tương ứng gần một FR (khoảng 20–25 story)

## Q3. [Chủ sản phẩm] Các yêu cầu phi chức năng (realtime ≤ 2 giây, thu hồi quyền 100%, bảo mật...) thể hiện thế nào?

A. Làm tiêu chí chấp nhận nằm trong các story liên quan; NFR thuần kỹ thuật (kiểm chứng S1–S4, lệnh kiểm tra trước commit) ghi là việc kỹ thuật, không viết thành story
B. Viết thành story riêng cho từng NFR
C. Không đưa vào story; để các bước thiết kế lo
X. Other (please specify)

[Answer]: A. Tiêu chí trong story liên quan; NFR thuần kỹ thuật ghi là việc kỹ thuật

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 5 persona: Khách tại bàn, Phục vụ, Bếp, Quản lý, Super admin
- Chia theo luồng ca phục vụ, 9 nhóm, khoảng 26 story cỡ vừa (Q1, Q2):
  1. Chuẩn bị quán (đăng nhập, cài đặt quán, bàn, menu, tài khoản, dữ liệu mẫu)
  2. Mở phiên và QR
  3. Khách đặt món (menu, giỏ chung, gửi đơn, History và hủy món)
  4. Bếp xử lý (bảng bếp, lùi trạng thái/làm lại, cập nhật realtime)
  5. Phục vụ (đặt hộ, phục vụ món, Sold out; màn đặt nhanh là Could)
  6. Checkout
  7. Thẻ món nâng cao (Should)
  8. Nguyên liệu (Should)
  9. AI (tư vấn: Should; giọng nói và tạo món nhanh: Could)
- Mỗi story có MoSCoW theo FR, đánh dấu "Skeleton" nếu thuộc lát cắt đầu-cuối; tiêu chí chấp nhận Given/When/Then
- NFR (realtime, thu hồi quyền, bảo mật, phân quyền...) là tiêu chí chấp nhận trong story liên quan; NFR16 (kiểm chứng S1–S4) và NFR15 (lệnh kiểm tra) ghi là việc kỹ thuật, không thành story (Q3)

- Looks correct
- Request changes

[Answer]: Looks correct
