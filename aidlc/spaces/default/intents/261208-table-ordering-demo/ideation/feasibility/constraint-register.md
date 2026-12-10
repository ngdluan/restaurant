# Danh sách ràng buộc (Constraint Register) — Demo đặt món tại bàn

Đầu vào: `aidlc/spaces/default/intents/261208-table-ordering-demo/ideation/intent-capture/intent-statement.md` (intent-statement) và `feasibility-questions.md`.

## Ràng buộc kỹ thuật

| ID | Ràng buộc | Nguồn | Mức độ |
|---|---|---|---|
| C-T1 | TypeScript monorepo | Yêu cầu ban đầu | Bắt buộc |
| C-T2 | Bun cho mọi thứ: workspaces, API, web, build, test | Q7 | Bắt buộc (có phương án dự phòng cho web, xem S1 trong feasibility-assessment) |
| C-T3 | API dùng ElysiaJS | Yêu cầu ban đầu | Bắt buộc |
| C-T4 | Web dùng TanStack Start và shadcn/ui | Yêu cầu ban đầu | Bắt buộc |
| C-T5 | Lưu trữ SQLite qua Drizzle ORM | Yêu cầu ban đầu | Bắt buộc |
| C-T6 | Realtime dùng Server-Sent Events (SSE) | Yêu cầu ban đầu, intent-statement | Bắt buộc |
| C-T7 | AI dùng Google Agent Development Kit (ADK) | Yêu cầu ban đầu | Bắt buộc (chưa kiểm chứng, xem S2) |
| C-T8 | Nhà cung cấp mô hình: DeepSeek là chính, Google AI Studio là dự phòng; chọn qua file `.env` | Q8 | Bắt buộc |
| C-T9 | Chưa có embedding, nhưng dữ liệu món phải có trường lưu vector cho tương lai | Q8 | Bắt buộc |
| C-T10 | Agent nhận toàn bộ món đang bán trong context (chưa có tìm kiếm/RAG) | Q8 | Bắt buộc cho bản demo |
| C-T11 | Khoá API và bí mật đọc từ biến môi trường (`.env`), không ghi cứng vào mã | Q8, quy tắc Construction của dự án | Bắt buộc |
| C-T12 | Giao diện chỉ tiếng Anh | intent-statement (Q13 bước trước) | Bắt buộc |
| C-T13 | Bản demo chạy độc lập, không tích hợp hệ thống ngoài | Q1 | Bắt buộc |

## Ràng buộc vận hành / môi trường

| ID | Ràng buộc | Nguồn |
|---|---|---|
| C-O1 | Chạy trên máy local; truy cập HTTPS từ điện thoại qua Cloudflare tunnel (tên miền và SSL do Cloudflare xử lý) | Q5 |
| C-O2 | Không có CI cho bản demo; mọi kiểm tra (lint, type-check, test) chạy bằng lệnh ở local | Q6, Q11 |
| C-O3 | Môi trường local phải dựng được từ repo sạch bằng các lệnh có tài liệu | Yêu cầu ban đầu ("chuẩn bị nền repo, môi trường local") |

## Ràng buộc tổ chức

| ID | Ràng buộc | Nguồn |
|---|---|---|
| C-G1 | Một người làm (cùng trợ lý AI) | Q3 |
| C-G2 | Thời hạn dưới 2 tuần | Q4 |
| C-G3 | Một người quyết định duy nhất là người yêu cầu; duyệt phạm vi, tiêu chí nghiệm thu, thiết kế, thứ tự thực hiện trước khi triển khai | intent-statement, stakeholder-map |
| C-G4 | Backlog có thứ tự cho: kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình quán nâng cao; thanh toán trực tuyến ngoài bản đầu | intent-statement |

## Ràng buộc pháp lý

| ID | Ràng buộc | Nguồn |
|---|---|---|
| C-R1 | Không có yêu cầu pháp lý đặc biệt cho bản demo; chỉ dùng dữ liệu thử, không dùng dữ liệu khách thật | Q2 |

## Ràng buộc nghiệp vụ (từ intent-statement)

| ID | Ràng buộc | Nguồn |
|---|---|---|
| C-B1 | Hai phiên (ví dụ 1-A, 1-B) có thể cùng mở trên một bàn vật lý; đơn và tổng tiền tách biệt theo phiên | Yêu cầu ban đầu |
| C-B2 | QR có thời hạn; sau checkout, mọi thiết bị của phiên bị từ chối khi đặt thêm món | Yêu cầu ban đầu, intent-statement |
| C-B3 | Phục vụ có quyền đặt hộ cho một phiên | Yêu cầu ban đầu |
| C-B4 | AI chỉ gợi ý; món chỉ vào giỏ khi khách xác nhận, và đơn vẫn phải được khách gửi | Q10 |
| C-B5 | Checkout: đóng phiên, hiển thị tổng tiền, thu hồi quyền; không thanh toán trực tuyến | intent-statement |

## Assumptions & Open Questions

None.
