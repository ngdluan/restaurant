# Câu hỏi yêu cầu phi chức năng U1

## Q1. Quy mô kiểm thử local

Để đặt mục tiêu kiểm thử hiệu năng có thể đo được cho bản demo local, bạn muốn dùng quy mô nào?

- A. 5 thiết bị đồng thời; 95% yêu cầu đọc menu và gửi đơn hoàn tất trong 2 giây trên mạng local, kiểm tra trong 5 phút.
- B. 10 thiết bị đồng thời; 95% yêu cầu đọc menu và gửi đơn hoàn tất trong 2 giây trên mạng local, kiểm tra trong 5 phút.
- X. Other (please specify)

[Answer]: X. kiểm tra hiệu năng cho vào backlog chưa cần thiết trong giai đoạn đoạn này

## Consolidated Summary Confirmation

- Kiểm tra hiệu năng và chỉ tiêu tải được đưa vào backlog; chưa đặt ngưỡng hiệu năng cho U1.
- Bản demo dùng môi trường local và dữ liệu mẫu; địa chỉ QR phải truy cập được từ thiết bị thử trên cùng mạng. HTTPS và tên miền thuộc backlog.
- Server kiểm tra danh tính và quyền cho từng thao tác, QR hết hạn sau 30 phút, không ghi bí mật vào log; đơn được lưu an toàn trước khi thông báo thành công.
- Khi bếp mất kết nối, giao diện thông báo và đồng bộ lại dữ liệu được phép; kiểm thử chạy local gồm kiểm tra quyền, gửi lại, lưu dữ liệu và phục hồi.
- Dùng TypeScript, Bun workspaces/Turborepo, TanStack Start, ElysiaJS, SQLite, Drizzle, shadcn/ui và SSE; chốt phiên bản sau khi kiểm chứng tương thích.

Các quyết định trên đã đúng để tôi viết yêu cầu phi chức năng U1 chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
