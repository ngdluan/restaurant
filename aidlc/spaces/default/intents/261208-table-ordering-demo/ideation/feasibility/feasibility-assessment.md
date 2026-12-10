# Đánh giá khả thi — Demo đặt món tại bàn

Đầu vào: `aidlc/spaces/default/intents/261208-table-ordering-demo/ideation/intent-capture/intent-statement.md` (intent-statement), các câu trả lời trong `feasibility-questions.md`. Không có nghiên cứu thị trường (bước đó không nằm trong kế hoạch).

## Kết luận

**Khả thi, có điều kiện.** Ca phục vụ hoàn chỉnh (hai phiên 1-A/1-B trên cùng bàn, QR có hạn, phục vụ đặt hộ, bếp cập nhật trạng thái qua SSE, checkout thu hồi quyền) là bài toán quen thuộc. Nó chạy độc lập, không có ràng buộc pháp lý, dùng một máy local, nên rủi ro kỹ thuật thấp. Rủi ro lớn nhất là **thời gian**: một người làm (cùng trợ lý AI) trong **dưới 2 tuần**, mà phạm vi vừa thêm AI tư vấn (Q9). Phần AI phụ thuộc vào hai thứ chưa được kiểm chứng: Google ADK chạy trên TypeScript/Bun, và ADK gọi được DeepSeek.

Điều kiện để giữ kết luận "khả thi":
1. Sắp thứ tự làm sao cho ca phục vụ không có AI chạy ổn trước. AI tư vấn là lát cắt cuối, có thể tắt mà không ảnh hưởng ca phục vụ.
2. Kiểm chứng sớm (trong 1–2 ngày đầu) ba điểm chưa chắc: Bun chạy được TanStack Start, ADK TypeScript chạy được trên Bun, và ADK gọi được DeepSeek. Nếu điểm nào không đạt, áp dụng phương án dự phòng ghi trong `raid-log.md`.

## Khả thi kỹ thuật theo từng phần

| Phần | Đánh giá | Lý do / phụ thuộc |
|---|---|---|
| Nền repo: TypeScript monorepo, Bun workspaces | Cao | Bun 1.4.4 đã có trên máy; người yêu cầu chọn Bun cho mọi thứ (Q7) |
| API: ElysiaJS + Drizzle ORM + SQLite | Cao | Stack do người yêu cầu chỉ định; một tiến trình, một file dữ liệu, không tích hợp ngoài (Q1) |
| Web: TanStack Start + shadcn/ui | Trung bình–cao | Chạy TanStack Start trên Bun (Q7) cần kiểm chứng sớm. Phương án dự phòng là Node 26 đã có trên máy |
| Phiên phục vụ 1-A/1-B trên cùng bàn vật lý | Cao | Logic nghiệp vụ thuần trong ứng dụng; không phụ thuộc bên ngoài |
| QR có hạn + thu hồi quyền khi checkout | Cao | Kiểm tra quyền ở phía máy chủ cho mọi lần đặt món; tiêu chí "bị từ chối 100% sau checkout" trong intent-statement kiểm chứng được bằng test |
| Realtime qua SSE (bếp ↔ khách ↔ phục vụ) | Cao, cần thiết kế kỹ phần kết nối lại | Tiêu chí intent-statement: mất kết nối rồi nối lại không mất và không nhân đôi đơn. Cần sự kiện có thứ tự và cơ chế đồng bộ lại khi kết nối lại |
| Truy cập từ điện thoại khách | Cao | Local + HTTPS qua Cloudflare tunnel (Q5); điện thoại không cần cùng mạng LAN |
| Cài đặt quán cơ bản (tên, logo, thông tin) | Cao | Màn hình quản lý đơn giản; logo là file ảnh lưu cục bộ |
| AI tư vấn ở màn chọn món (Q9) | Trung bình — chưa kiểm chứng | ADK trên TypeScript/Bun và việc ADK gọi DeepSeek chưa được kiểm chứng trong dự án này. Thiết kế đơn giản (đưa toàn bộ món đang bán vào context, Q8) giảm độ phức tạp. Khách phải xác nhận từng gợi ý (Q10) |
| Trường lưu vector cho embedding sau này (Q8) | Cao | Chỉ cần chừa chỗ lưu trong dữ liệu món; chưa cần tìm kiếm vector trong bản demo |

## Khả thi về tổ chức và thời gian

| Hạng mục | Đánh giá | Ghi chú |
|---|---|---|
| Đội ngũ | Một người + trợ lý AI (Q3) | Không có chi phí phối hợp. Ngược lại, không có người thứ hai rà soát hay kiểm thử thủ công |
| Thời hạn | Dưới 2 tuần (Q4) | Chặt: ca phục vụ cộng AI tư vấn cộng cài đặt quán, cho bốn vai trò (quản lý, phục vụ, bếp, khách) |
| CI | Không cần cho bản demo (Q6, Q11) | Giảm việc. Chất lượng dựa vào lệnh kiểm tra chạy ở local. Mức phủ test 80% của phạm vi mvp sẽ được kiểm ở bước Build and Test tại máy local, không phải trên CI |
| Pháp lý | Không có yêu cầu đặc biệt (Q2) | Chỉ dùng dữ liệu thử |
| Tích hợp | Không (Q1) | Không có phụ thuộc bên ngoài, trừ API AI và Cloudflare tunnel |

## Thay đổi phạm vi so với bước trước

Tài liệu intent-statement đã duyệt ghi "AI tư vấn" nằm ngoài bản đầu. Ở bước này người yêu cầu đã quyết định **đưa AI tư vấn vào bản demo**, đặt ở màn chọn món (Q9). Thay đổi này cần được phản ánh ở bước Scope Definition tiếp theo. Các mục khác trong backlog (kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình quán nâng cao) và thanh toán trực tuyến vẫn nằm ngoài bản đầu.

## Kiểm chứng sớm được đề xuất

| # | Cần chứng minh | Đạt khi | Nếu không đạt |
|---|---|---|---|
| S1 | TanStack Start chạy dưới Bun (dev và build) | Trang mẫu render ở chế độ server, chạy được `bun run dev` và `bun run build` | Chạy riêng phần web bằng Node; giữ Bun cho workspaces, API, test |
| S2 | Google ADK (TypeScript) chạy trong tiến trình Bun | Một agent tối thiểu trả lời một câu hỏi | Gọi API mô hình trực tiếp qua một lớp adapter mỏng; ghi nhận lệch khỏi ràng buộc dùng ADK để người yêu cầu duyệt |
| S3 | ADK gọi được DeepSeek, fallback sang Google AI Studio theo cấu hình `.env` | Tắt khoá DeepSeek thì yêu cầu tự chuyển sang Google | Dùng Google AI Studio làm nhà cung cấp chính cho bản demo |
| S4 | SSE qua Cloudflare tunnel giữ kết nối và đẩy sự kiện ngay | Sự kiện tới điện thoại qua tunnel mà không bị giữ lại; kết nối lại khi rớt | Thêm nhịp "heartbeat" định kỳ và tắt nén/đệm cho luồng sự kiện |

## Assumptions & Open Questions

- [assumption] Số món đang bán trong bản demo đủ nhỏ để đưa toàn bộ vào context của agent mà không vượt giới hạn mô hình (dựa trên Q8: "số lượng sp lúc demo ít").
- [assumption] Cloudflare tunnel không cắt kết nối SSE mở lâu; kiểm chứng ở S4.
- [assumption] Chi phí gọi DeepSeek / Google AI Studio trong lúc demo không đáng kể và người yêu cầu tự cung cấp khoá API.
