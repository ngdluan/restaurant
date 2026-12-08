# Đánh giá tính khả thi của MVP đặt món tại bàn

## Kết luận

**Khả thi có điều kiện** cho một quán và một ca chạy thử với dữ liệu mẫu. Cần xác nhận hai điều trước khi lên lịch chạy thử: các thiết bị thực tế cùng truy cập được URL HTTPS và cấu hình đã chọn chạy được trọn luồng hai phiên, kể cả khi mất kết nối ngắn. Cơ sở nghiệp vụ nằm trong [mục tiêu MVP](../intent-capture/intent-statement.md), phần điều kiện chạy thử nằm trong [câu trả lời đã xác nhận](./feasibility-questions.md).

## Các điểm cần kiểm chứng sớm

| Hạng mục | Nhận định | Bằng chứng cần có |
|---|---|---|
| Nền dự án và kiểm tra tự động | Đề xuất Bun workspaces cho TypeScript monorepo. Máy local hiện có Bun 1.4.4 và Node.js v26.12.1, thư mục chưa có Git, package manifest hay pipeline ứng dụng. Các phiên bản quan sát được là điểm xuất phát để kiểm tra tương thích. | Chạy lại được từ thư mục sạch với runtime và lockfile xác định. Cài phụ thuộc, kiểm tra kiểu, chạy test và build bằng các lệnh có thể tái dùng trên CI. |
| Runtime web và API | Elysia có hỗ trợ SSE. TanStack Start có hướng dẫn chạy trên Bun với React 19, cũng có hướng dẫn cho Node.js. Đề xuất thử Bun cho API và kiểm chứng riêng build/run của web trước khi chốt runtime web. | Build và chạy được web, API, cả kết nối sự kiện trên bản build. Kết quả kiểm chứng quyết định phiên bản và runtime cho local cùng CI. |
| Dữ liệu và cách ly phiên | SQLite và Drizzle ORM phù hợp để thử ca một quán. Giả định cần kiểm chứng là một nơi ghi dữ liệu với dung lượng demo. SQLite WAL cho phép đọc song song với ghi và vẫn chỉ có một tác vụ ghi tại một thời điểm. | Kiểm tra hai nhóm gửi đơn gần đồng thời và checkout trùng lúc xác nhận đơn. Quan sát đơn thuộc đúng phiên, thao tác được chấp nhận xuất hiện một lần và thao tác sau checkout bị chặn. |
| Quyền và QR | Luồng có quyền khách theo phiên, quyền phục vụ đặt hộ, quyền bếp cập nhật trạng thái và quyền quản lý mở phiên. Cần chốt người được checkout và quy tắc hiệu lực giữa QR, quyền đã cấp và phiên phục vụ. | Thử QR hết hạn trong lúc phiên còn mở, thử lại quyền đặt món đã cấp sau checkout và xác nhận checkout 1-A không làm 1-B mất quyền. |
| SSE và mạng thực tế | Đề xuất dùng SSE để bếp nhận đơn và nhóm người dùng được phân quyền nhận cập nhật trạng thái. Giả định cần kiểm chứng là URL HTTPS đã chọn truyền sự kiện kịp thời và giao diện bắt kịp trạng thái sau khi nối lại. | Chạy trên thiết bị dùng cho buổi thử. Gửi đơn lúc bếp mất kết nối ngắn, nối lại rồi kiểm tra màn hình đã bắt kịp, không hiện trùng và không lộ dữ liệu phiên khác. |
| Tích hợp và AI | Demo chạy độc lập với dữ liệu mẫu. Tích hợp AI tư vấn thuộc backlog và sẽ dùng Google ADK. Tài liệu TypeScript của ADK nêu yêu cầu Node.js riêng, vì vậy tương thích của phần này có thể đánh giá khi làm AI. | Đường đặt món, bếp và checkout chạy được trong buổi thử mà không cần tài khoản Google ADK hoặc tích hợp hệ thống của quán. |

Đưa việc chuẩn bị repo, môi trường local và các lệnh kiểm tra dùng cho CI vào kế hoạch sớm, song song với làm rõ nghiệp vụ. Chọn nền tảng CI sau và ghi riêng phần nào đã chạy được local, phần nào còn chờ chạy trên CI. Thứ tự chi tiết, nội dung triển khai và tiêu chí nghiệm thu sẽ được trình tại các điểm review.

## Nguồn kỹ thuật và giới hạn đánh giá

- [Bun Workspaces](https://bun.com/docs/pm/workspaces) và [TanStack Start Hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting#bun) mô tả khả năng và điều kiện runtime. Tổ hợp phiên bản của dự án vẫn cần chạy thử.
- [Elysia SSE](https://elysiajs.com/essential/handler#server-sent-events-sse) và [đặc tả SSE của WHATWG](https://html.spec.whatwg.org/multipage/server-sent-events.html) xác nhận hỗ trợ truyền sự kiện và nối lại từ phía trình duyệt. Cách ứng dụng bắt kịp dữ liệu cần kiểm tra riêng.
- [SQLite WAL](https://www.sqlite.org/wal.html) mô tả giới hạn ghi đồng thời. [Google ADK TypeScript](https://adk.dev/get-started/typescript/) nêu yêu cầu runtime trong hướng dẫn bắt đầu.
- Điều kiện nền dự án được kiểm tra tại máy local trước khi triển khai. Chưa chạy kiểm thử ứng dụng, CI hoặc ca phục vụ trên thiết bị tại quán.
