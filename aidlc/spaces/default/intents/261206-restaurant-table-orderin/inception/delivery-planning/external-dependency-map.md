# Phụ thuộc ngoài phần mã

Căn cứ: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [giao diện](../refined-mockups/mockups.md), [thành phần](../domain-design/components.md), [phần việc](../units-generation/unit-of-work.md), [phụ thuộc](../units-generation/unit-of-work-dependency.md), [ánh xạ](../units-generation/unit-of-work-story-map.md), [hợp đồng](../contract-design/contract-summary.md) và [cách làm](../practices-discovery/team-practices.md).

Một **Bolt** là một đợt xây dựng có kết quả chạy được.

| Phụ thuộc | Ảnh hưởng | Tình trạng và cách xử lý |
|---|---|---|
| Phiên bản Bun và các gói | Bolt 1 | Kiểm chứng cài sạch và ghim phiên bản; chưa xác nhận tổ hợp chạy thực tế. |
| Dữ liệu và tài khoản mẫu | Bolt 1–5 | Chuẩn bị cùng môi trường local; không cần dữ liệu cá nhân khách. |
| Quyết định nghiệp vụ món mang về và điều chỉnh | Bolt 4 | Làm rõ và xin duyệt trong thiết kế chức năng trước khi xây. |
| Lệnh kiểm chứng xuyên suốt và phạm vi đo coverage | Các checkpoint | Chưa có lệnh thực thi vì repo ứng dụng chưa được tạo. Chốt khi đã có công cụ và dịch vụ chạy được. |
| Nền tảng CI | Sau khi có repo và lựa chọn nền tảng | Lệnh local tái dùng được; không khẳng định CI đã chạy. |
| Tên miền/HTTPS và thiết bị tại quán | Backlog chạy thử tại quán | MVP ưu tiên local; trước lượt thử HTTPS sau này cần người dùng xác nhận thời điểm và kiểm tra mạng. |
| DeepSeek, Google AI Studio, Google ADK và embedding | Backlog AI | Không chặn luồng demo. Xác nhận tích hợp, fallback và cấu trúc vector khi thực hiện AI. |
