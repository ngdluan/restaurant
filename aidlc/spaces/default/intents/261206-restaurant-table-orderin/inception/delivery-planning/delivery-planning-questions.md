# Câu hỏi lập kế hoạch thực hiện

## Q1. [Chủ sản phẩm] Ưu tiên sau lát cắt đầu tiên

Bạn đã chọn thực hiện trước lát cắt một phiên chạy xuyên suốt và chia các phần sau theo luồng, không có hạn cố định. Khi chi tiết hóa kế hoạch sau lát cắt này, ưu tiên nào giúp quyết định việc cần kiểm chứng sớm?

- A. Ưu tiên rủi ro sai phiên, sai quyền, đồng thời và mất cập nhật trước khi hoàn thiện giao diện.
- B. Ưu tiên trải nghiệm khách và giao diện trước, rồi hoàn thiện các tình huống biên.
- X. Other (please specify)

[Answer]: B

## Q2. [Phát triển] Cách nhóm phần việc

Một đợt thực hiện là một lượt xây dựng có kết quả chạy được và tiêu chí hoàn thành rõ ràng. Với năm phần việc đã duyệt, bạn muốn nhóm thế nào?

- A. Mỗi đợt ứng với một phần việc U1–U5, thực hiện theo các phụ thuộc đã xác định.
- B. Gộp các phần liên quan thành ít đợt hơn. Nêu phần nào bạn muốn gộp.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Hoàn thành và duyệt lát cắt một phiên chạy xuyên suốt trước.
- Sau lát cắt đầu tiên, ưu tiên trải nghiệm khách và giao diện, rồi hoàn thiện các tình huống biên. Vẫn giữ đầy đủ kiểm thử quyền, sai phiên, đồng thời và phục hồi trước khi nghiệm thu MVP.
- Mỗi đợt thực hiện tương ứng một phần việc U1–U5 và tôn trọng các phụ thuộc đã duyệt.
- Chuẩn bị nền Turborepo, môi trường local và lệnh kiểm tra có thể dùng trong CI. Ưu tiên kiểm thử local; HTTPS, tên miền và nền tảng CI chưa chốt.

Các quyết định trên đã đúng để tôi lập kế hoạch thực hiện chưa?

- Looks correct
- Request changes

[Answer]: Looks correct

## Q3. [Chủ sản phẩm] Sửa ánh xạ trước khi xây dựng

Kiểm tra còn hai mục tiêu ánh xạ không hợp lệ ở US1.2 và US3.1 trong Units Generation. Bạn muốn xử lý thế nào?

- A. Quay lại Units Generation để sửa và kiểm tra lại.
- B. Giữ nguyên tài liệu hiện tại.
- X. Other (please specify)

[Answer]:
