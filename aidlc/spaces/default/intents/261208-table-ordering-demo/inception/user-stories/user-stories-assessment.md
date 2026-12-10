# Đánh giá — Có cần User Stories không

## Quyết định

**Execute**: viết user story cho bản demo.

## Lý do

- Sản phẩm có nhiều nhóm người dùng với mục tiêu và thiết bị khác nhau: khách (điện thoại, không tài khoản), phục vụ (điện thoại), bếp (màn lớn), quản lý và super admin (máy tính).
- Logic nghiệp vụ phức tạp:
  - phiên và QR dùng một lần;
  - giỏ chung nhiều thiết bị;
  - trạng thái từng món, lùi trạng thái và làm lại;
  - checkout có xử lý món chưa phục vụ;
  - xung đột thao tác đồng thời;
  - phân quyền theo vai trò.
- Người yêu cầu đã chọn làm dần theo user story và demo những story đã xong (Scope Q5). Story là đơn vị để lên kế hoạch và để demo.
- Phân quyền theo vai trò và tiêu chí thành công (NFR1, NFR5) cần được kiểm theo góc nhìn của từng người dùng.

## Yếu tố đã xét

| Yếu tố | Đánh giá |
|---|---|
| Loại dự án | Greenfield, sản phẩm mới |
| Phần hướng tới người dùng | Toàn bộ: 5 nhóm người dùng, khoảng 15 màn hình (`wireframes.md`) |
| Độ phức tạp | Trung bình đến cao (FR1–FR15, NFR1–NFR16 trong `requirements.md`) |
| Phối hợp | Một người làm; story giúp chia việc theo lát cắt và đo tiến độ |

## Chỗ story mang lại nhiều giá trị nhất

- **Ca phục vụ đầu-cuối:** đây là lát cắt tối thiểu ở `requirements.md`. Story cho biết ca phục vụ chạy được khi nào.
- **Các góc khó** (QR, giỏ chung, xung đột, checkout): tiêu chí chấp nhận dạng Given/When/Then biến các góc này thành test.
- **Thứ tự làm và cắt bớt:** mỗi story có mức MoSCoW để Delivery Planning sắp thứ tự.
