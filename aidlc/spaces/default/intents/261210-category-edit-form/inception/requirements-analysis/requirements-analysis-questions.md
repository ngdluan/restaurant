# Requirements Analysis Questions

Bối cảnh: mô tả của bạn đã rõ cho màn M4 (menu quản trị). Quét code cho thấy cùng một mẫu lỗi (form Pixabay lồng trong form cha) cũng có thể xảy ra ở màn nguyên liệu M6 (`ingredients-view.tsx`). Hai câu hỏi dưới đây là phần còn mơ hồ.

## Q1. [Sản phẩm] Có sửa cả màn nguyên liệu (M6) không?

Lỗi Pixabay xoá form có cùng nguyên nhân tiềm ẩn ở màn nguyên liệu (M6). Sửa luôn sẽ làm phạm vi rộng hơn yêu cầu ban đầu (chỉ M4) nhưng tránh lỗi tái diễn.

A. Chỉ sửa M4 (danh mục) như yêu cầu, ghi chú M6 là việc sau
B. Sửa cả M4 và M6 (cùng một nguyên nhân gốc)
X. Other (please specify)

[Answer]: B

## Q2. [Sản phẩm] Form danh mục có nút Cancel/đóng không?

Bạn nói form chỉ hiện khi bấm "Add category" hoặc icon sửa và đóng sau khi bấm add/save. Nếu mở nhầm thì cần cách đóng mà không lưu.

A. Có nút Cancel để đóng form mà không lưu
B. Không cần, chỉ đóng sau khi lưu
X. Other (please specify)

[Answer]: A
