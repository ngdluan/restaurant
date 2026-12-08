# Kiểm tra trước giai đoạn xây dựng

**Kết quả: FAIL** — còn hai mục tiêu ánh xạ không hợp lệ ở Units Generation.

| Nguồn | Kết quả | Phát hiện |
|---|---|---|
| user-stories/traceability.json | PASS | Không có mục thiếu hoặc mục tiêu không hợp lệ. |
| domain-design/traceability.json | PASS | Không có mục thiếu hoặc mục tiêu không hợp lệ. |
| units-generation/traceability.json | FAIL | US1.2 ghi mục tiêu `U1, U2`; US3.1 ghi `U1, U3`. Bộ kiểm tra yêu cầu một Unit hợp lệ cho mỗi mục tiêu. |

Cần quay lại tài liệu ánh xạ của Units Generation, sửa và kiểm tra lại trước khi chuyển sang xây dựng. Hai nhận xét kiến trúc về phân bổ tiêu chí và loại Unit đã được người dùng duyệt như rủi ro và vẫn cần xem xét trong thiết kế chi tiết.
