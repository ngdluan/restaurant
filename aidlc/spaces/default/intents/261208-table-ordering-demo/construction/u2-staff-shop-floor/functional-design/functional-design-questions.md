# Câu hỏi Functional Design — U2 `u2-staff-shop-floor`

Phạm vi U2: A1 (tài khoản và vai trò), M8 (thông tin quán và thương hiệu), M7 (bàn), hộp thoại "Session expired", C6 hiển thị liên hệ. Các thực thể `StaffAccount`, `ShopSettings`, `DiningTable` đã có từ U1; U2 thêm chức năng quản trị lên trên chúng.

Phần lớn hành vi đã được yêu cầu chốt (FR1.2, FR1.6, FR1.7, FR2.1, FR10.1–FR10.3, AC1.2.x, AC1.3.x, AC1.5.x). Dưới đây chỉ là những điểm còn cần bạn quyết.

## Q1. Logo lưu ở đâu?

FR10.1 cho phép JPEG, PNG, WebP hoặc SVG, tối đa 2 MB. U1 đã có cột `logoPath` trong `ShopSettings`.

- A. Lưu file trong thư mục `data/` trên đĩa, `logoPath` trỏ tới file; máy chủ phục vụ qua một đường dẫn cố định (Recommended). Sao lưu SQLite không kèm logo, nhưng logo dễ thay và chỉ có một file.
- B. Lưu nội dung logo ngay trong SQLite. Sao lưu `VACUUM INTO` có luôn logo, nhưng làm cơ sở dữ liệu to hơn.
- X. Other (please specify)

[Answer]: A

## Q2. SVG có được nhận không, và xử lý an toàn ra sao?

SVG có thể chứa script. FR10.1 đã cho phép SVG.

- A. Nhận SVG, nhưng chỉ hiển thị qua thẻ ảnh (`<img>`), không chèn trực tiếp vào trang, và phục vụ kèm header chặn script (Recommended). Không cần thư viện làm sạch.
- B. Nhận SVG nhưng từ chối file có `<script>`, thuộc tính `on*` hoặc liên kết ngoài.
- C. Bỏ SVG, chỉ nhận JPEG, PNG, WebP. Phải sửa FR10.1.
- X. Other (please specify)

[Answer]: A

## Q3. Cảnh báo tương phản của màu chính

Wireframe M8 có cảnh báo tương phản. Cần chốt cách tính và hành vi.

- A. Tính tỷ lệ tương phản giữa màu chính và chữ trắng theo công thức WCAG; dưới 4,5:1 thì hiện cảnh báo nhưng vẫn cho lưu (Recommended).
- B. Như A, nhưng dưới 3:1 thì chặn không cho lưu, từ 3:1 đến 4,5:1 chỉ cảnh báo.
- C. Không cảnh báo; chỉ kiểm định dạng `#RRGGBB`.
- X. Other (please specify)

[Answer]: A

## Q4. Sửa bàn đang có phiên mở

AC1.3.3 chỉ chặn xóa khi bàn có phiên mở. Chưa nói về sửa.

- A. Cho đổi tên, số ghế và khu vực bất cứ lúc nào; tên bàn trên các phiên cũ và phiên đang mở hiển thị theo tên mới (Recommended). Đơn giản, một nơi giữ tên.
- B. Cho đổi số ghế và khu vực, nhưng chặn đổi tên khi bàn có phiên mở.
- C. Chặn mọi sửa khi bàn có phiên mở.
- X. Other (please specify)

[Answer]: A

## Q5. Phần Could trong A1: đặt lại mật khẩu và khóa tài khoản trên giao diện

FR1.8 và AC1.5.5 là Could. FR15.3 đã có lệnh local đặt lại mật khẩu làm đường dự phòng.

- A. Làm luôn trong U2 (Recommended). Vì U1 đã có sẵn thu hồi phiên khi đổi mật khẩu, phần thêm chỉ là hai thao tác API, hai nút ở A1 và test.
- B. Chưa làm; để A1 chỉ tạo tài khoản và đổi vai trò. Lệnh local vẫn là cách khôi phục duy nhất.
- X. Other (please specify)

[Answer]: A
