# Requirements Analysis Questions

## Q1. Số lượng ảnh món và ảnh bìa

Một món có tối đa bao nhiêu ảnh, và ảnh bìa được chọn thế nào?

A. Tối đa 8, ảnh đầu tiên là ảnh bìa, có thể sắp xếp lại
B. Tối đa 5, ảnh đầu tiên là ảnh bìa
C. Không giới hạn
X. Other (please specify)

[Answer]: A

## Q2. Đơn vị lượng nguyên liệu dùng cho món

A. Dùng đơn vị riêng của nguyên liệu (g, ml, pcs); món lưu số lượng dạng số
B. Mỗi món tự nhập đơn vị dạng văn bản
X. Other (please specify)

[Answer]: A

## Q3. Trường tồn kho của nguyên liệu (chưa có logic tính toán)

A. Chỉ số lượng tồn kho (theo đơn vị của nguyên liệu) và ảnh
B. Số lượng tồn kho và ngưỡng cảnh báo sắp hết (chỉ lưu, chưa cảnh báo)
X. Other (please specify)

[Answer]: A

## Q4. AI fill cho danh mục và Pixabay trong drawer ảnh dùng chung

A. AI điền mô tả từ tên; ô tìm Pixabay được gợi ý sẵn theo tên; khoá `PIXABAY_API_KEY` đọc từ `.env` phía server
B. AI chỉ điền mô tả; tìm Pixabay hoàn toàn thủ công
X. Other (please specify)

[Answer]: A
