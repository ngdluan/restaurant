# Kết quả xây dựng U1

## Phạm vi

Hai app web/API, dữ liệu SQLite qua Drizzle, migration và seed, quản lý tạo QR cho một phiên, khách xác nhận đơn và bếp nhận SSE. Chi tiết tệp nguồn thuộc [source-manifest](./source-manifest.json); hướng dẫn khởi động tại [local-u1](../../../../../docs/local-u1.md).

## Kiểm tra

Theo kết quả chạy của người triển khai: 55 kiểm thử Vitest và một luồng Playwright đạt, bao gồm gián đoạn và phục hồi bếp. Coverage gộp `apps/api/src/**/*.ts` và `apps/web/src/**/*.{ts,tsx}` đạt 84,97% dòng. Format, lint, typecheck, build và cài đặt theo lockfile đã đạt. Kiểm thử Playwright yêu cầu chạy trình duyệt ngoài sandbox do lỗi EPERM trong sandbox; cần xác nhận môi trường tương đương khi chạy lại.

## Giới hạn và khác biệt

Mới là U1 một phiên; U2–U5 chưa triển khai. Cấu hình nền tảng CI, HTTPS và kiểm thử hiệu năng chưa thực hiện theo phạm vi đã duyệt. Không có bằng chứng CI đã chạy. Đã ghi nhận cảnh báo trình duyệt về notFoundComponent; không làm hỏng kiểm thử đã chạy. Trong quá trình chẩn đoán, khóa DeepSeek từ biến môi trường đã xuất hiện ở đầu ra công cụ; người dùng đã được khuyến nghị thu hồi và thay khóa.

Đã sửa và kiểm thử các trường hợp phục hồi quyền khách sau tải lại, đối chiếu đơn chưa rõ kết quả và từ chối body API sai kiểu sau lần kiểm tra độc lập đầu tiên.

Các kết quả trên cần được rà soát độc lập và xác nhận lại trước khi coi là nghiệm thu.
