# Nhật ký RAID — Demo đặt món tại bàn

Đầu vào: `aidlc/spaces/default/intents/261208-table-ordering-demo/ideation/intent-capture/intent-statement.md` (intent-statement), `feasibility-assessment.md`, `constraint-register.md`.

Thang đo: Khả năng (Thấp/TB/Cao) × Ảnh hưởng (Thấp/TB/Cao).

## Risks (Rủi ro)

| ID | Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu / dự phòng |
|---|---|---|---|---|
| R1 | Không kịp dưới 2 tuần, vì phạm vi gồm ca phục vụ, AI tư vấn, cài đặt quán và bốn vai trò, mà chỉ một người làm | Cao | Cao | Làm ca phục vụ không có AI trước; AI là lát cắt cuối và có công tắc tắt. Scope Definition chốt thứ tự cắt giảm nếu trễ |
| R2 | Google ADK (TypeScript) chạy không ổn định dưới Bun | TB | Cao | Kiểm chứng S2 ngay ngày đầu; dự phòng là gọi API mô hình qua adapter mỏng, cần người yêu cầu duyệt vì lệch ràng buộc C-T7 |
| R3 | ADK không gọi được DeepSeek trực tiếp | TB | TB | Kiểm chứng S3; dự phòng là dùng Google AI Studio làm nhà cung cấp chính cho bản demo |
| R4 | TanStack Start gặp vấn đề tương thích khi chạy dưới Bun | Thấp–TB | TB | Kiểm chứng S1; dự phòng là chạy web bằng Node 26 |
| R5 | SSE bị đệm hoặc rớt qua Cloudflare tunnel, làm màn hình bếp hay khách không cập nhật | TB | Cao | Kiểm chứng S4; heartbeat định kỳ; khi kết nối lại thì đồng bộ lại toàn bộ trạng thái; không phụ thuộc thứ tự tới của sự kiện |
| R6 | Đơn bị nhân đôi khi khách bấm gửi hai lần hoặc mạng chập chờn | TB | Cao | Mỗi lần gửi đơn mang một khoá chống trùng; máy chủ là nguồn sự thật duy nhất |
| R7 | Phiên đã checkout vẫn đặt được món (do trạng thái cũ trên thiết bị) | TB | Cao | Mọi lần đặt món kiểm tra quyền phiên ở máy chủ; có test tự động cho trường hợp này |
| R8 | AI gợi ý món đã hết hoặc không có trong menu | TB | TB | Chỉ đưa món đang bán vào context; kiểm tra lại món ở máy chủ khi khách xác nhận |
| R9 | Không có CI và không có người thứ hai rà soát nên lỗi lọt qua | TB | TB | Một lệnh kiểm tra tổng ở local (lint, type-check, test) chạy trước mỗi lần commit; kịch bản ca phục vụ có test tự động end-to-end |
| R10 | Giao diện chỉ tiếng Anh làm khách Việt Nam khó tự đặt món (đã được ghi nhận khi duyệt intent-statement) | TB | TB | Người yêu cầu đã chọn; ghi nhận để kiểm khi thử với khách lần đầu |
| R11 | Rò rỉ khoá API DeepSeek/Google | Thấp | Cao | Khoá chỉ nằm trong `.env`, không commit; mẫu `.env.example` không chứa giá trị thật |

## Assumptions (Giả định)

| ID | Giả định | Cần xác nhận ở |
|---|---|---|
| A1 | Số món trong bản demo đủ nhỏ để đưa toàn bộ vào context của agent | Requirements Analysis |
| A2 | Người yêu cầu cung cấp khoá API DeepSeek và Google AI Studio; chi phí demo không đáng kể | Requirements Analysis |
| A3 | Cloudflare tunnel không cắt kết nối SSE mở lâu | Kiểm chứng S4 |
| A4 | Một máy chủ local, một file SQLite đủ cho tải của bản demo (một quán, vài bàn) | Domain Design / NFR |
| A5 | Thời hạn QR, cách nhân viên đăng nhập và chuyển vai trò, và quyền cụ thể của từng vai trò sẽ được chốt ở Requirements Analysis | Requirements Analysis |

## Issues (Vấn đề hiện có)

| ID | Vấn đề | Hướng xử lý |
|---|---|---|
| I1 | Phạm vi đã duyệt ở intent-statement ghi AI tư vấn nằm ngoài bản đầu, nhưng ở bước này người yêu cầu đưa AI vào bản demo (Q9) | Cập nhật ở Scope Definition |
| I2 | Yêu cầu ban đầu có "kiểm tra CI", nhưng người yêu cầu xác nhận không cần CI cho bản demo (Q11) | Đã giải quyết: dùng kiểm tra ở local |

## Dependencies (Phụ thuộc)

| ID | Phụ thuộc | Loại | Ảnh hưởng nếu thiếu |
|---|---|---|---|
| D1 | API DeepSeek | Bên ngoài | AI chuyển sang dự phòng Google |
| D2 | API Google AI Studio | Bên ngoài | Nếu cả hai đều thiếu, AI tư vấn không hoạt động; ca phục vụ vẫn chạy |
| D3 | Cloudflare tunnel và tên miền của người yêu cầu | Bên ngoài | Điện thoại khách không truy cập được bản demo qua HTTPS |
| D4 | Kết quả kiểm chứng S1–S4 | Nội bộ | Chặn việc chốt thiết kế runtime và AI |

## Assumptions & Open Questions

- [assumption] Các giả định A1–A5 ở trên chưa được xác nhận; chúng sẽ được xử lý ở các bước ghi trong cột "Cần xác nhận ở".
