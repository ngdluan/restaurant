# Câu hỏi Functional Design — U3 `u3-menu-catalog`

Các câu hỏi dưới đây là các điểm mà yêu cầu chưa chốt hoặc cần người làm quyết định. Câu trả lời được ghi lại như người làm đã chọn.

## Q1. M5 nhập giá thế nào?

FR9.2 nói giá bán được tính từ giá gốc và % giảm khi có FR11.

- A. Giá bán nhập tay, giá gốc và % giảm là tùy chọn (khuyến nghị)
- B. Luôn nhập giá gốc và % giảm
- X. Other (please specify)

[Answer]: X. Người làm nhập **giá gốc** và **giá bán**. Nếu không nhập giá gốc thì mặc định bán nguyên giá. **% giảm do hệ thống tính toán và làm tròn**, người dùng không nhập.

## Q2. Tên món và tên nhóm có được trùng không?

- A. Tên nhóm không trùng, tên món không trùng trong cùng nhóm (khuyến nghị)
- B. Cho trùng
- X. Other (please specify)

[Answer]: X. Tên nhóm và tên món đều **unique**. Quản lý size (biến thể) của món đưa vào backlog.

## Q3. M4 có cho sắp xếp lại thứ tự nhóm món không?

- A. Không, nhóm mới nằm cuối (khuyến nghị)
- B. Có nút lên/xuống cho từng nhóm
- X. Other (please specify)

[Answer]: X. Nên có tùy chọn sắp xếp để ưu tiên hiển thị, vì có nhóm là nhóm bán chính của quán và có nhóm là nhóm phụ.

## Q4. Giới hạn số để chặn nhập nhầm

- A. Giá ≤ 100.000.000 VND, kcal ≤ 10.000 (khuyến nghị)
- B. Giá ≤ 10.000.000 VND, kcal ≤ 5.000
- C. Không đặt trần
- X. Other (please specify)

[Answer]: A. Giá ≤ 100.000.000 VND, kcal ≤ 10.000.

## Q5. % giảm tính từ giá gốc và giá bán làm tròn theo cách nào?

- A. Làm tròn gần nhất (khuyến nghị)
- B. Làm tròn xuống
- X. Other (please specify)

[Answer]: A. Làm tròn gần nhất.

## Q6. Mức giảm tính ra lớn hơn 90% thì xử lý thế nào?

- A. Từ chối, báo lỗi dưới ô giá bán (khuyến nghị)
- B. Cho lưu, nhãn hiện -91% tới -100%
- X. Other (please specify)

[Answer]: B. Cho lưu, nhãn hiện -91% tới -100%.

## Giả định đã dùng (không hỏi)

- **Phạm vi unique của tên món:** Q2 nói "tên món là unique" nên tên món không trùng trên toàn menu (mọi nhóm), chỉ tính các món chưa lưu trữ. Tên nhóm và tên nguyên liệu cũng không trùng, so sánh không phân biệt hoa thường và bỏ khoảng trắng đầu cuối.
- **Cách sắp xếp nhóm:** nút lên/xuống cho từng nhóm (Q3), không kéo thả.
- **Ảnh món:** tải lên bằng route riêng như logo ở U2, vì ảnh (5 MB) lớn hơn giới hạn thân của route thường.
