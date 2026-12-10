# Quy tắc phát hiện được (Discovered Rules)

Chỉ ghi các ràng buộc cứng do chính người làm nêu ở các stage trước và đã xác nhận
lại trong phần tóm tắt của buổi phỏng vấn. Nguồn: `ideation/feasibility/feasibility-questions.md`
(Q2, Q8) và `ideation/feasibility/constraint-register.md` (C-T11, C-R1).

## Mandated

- ALWAYS đọc khoá API (DeepSeek, Google AI Studio) và mọi bí mật khác từ biến môi trường qua file `.env`; chỉ commit `.env.example` không chứa giá trị thật (Q8, C-T11).

## Forbidden

- NEVER ghi cứng khoá API hay bí mật vào mã nguồn, và NEVER commit file `.env` chứa giá trị thật (Q8, C-T11).
- NEVER dùng dữ liệu khách hàng thật trong bản demo; chỉ dùng dữ liệu thử (Q2, C-R1).
