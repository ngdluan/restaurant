# Câu hỏi làm rõ — Feasibility & Constraints

Đầu vào: `aidlc/spaces/default/intents/261208-table-ordering-demo/ideation/intent-capture/intent-statement.md`.

Đã biết từ yêu cầu và môi trường hiện tại (không hỏi lại): TypeScript monorepo, ElysiaJS, TanStack Start, SQLite, Drizzle ORM, shadcn/ui, SSE, Google ADK cho AI (AI tư vấn nằm trong backlog), đề xuất Bun workspaces; repo có remote GitHub (`ngdluan/restaurant`); máy hiện có Bun 1.4.4 và Node 26.

## Q1. [Kiến trúc] Bản demo có phải tích hợp với hệ thống nào đang có không?

Bối cảnh: quyết định bản demo có thể chạy độc lập hay phải nói chuyện với hệ thống khác (ảnh hưởng rủi ro và thời gian).

A. Không — bản demo chạy độc lập, không tích hợp hệ thống nào
B. Có máy POS hoặc máy in bếp hiện có cần kết nối
C. Có phần mềm kế toán / hoá đơn điện tử cần kết nối
D. Chưa xác định
X. Other (please specify)

[Answer]: A. Không — bản demo chạy độc lập, không tích hợp hệ thống nào

## Q2. [Pháp lý] Có yêu cầu pháp lý hoặc dữ liệu nào áp dụng cho bản demo không?

Bối cảnh: bản demo không thanh toán trực tuyến và khách vào qua QR, chưa có tài khoản khách. Dữ liệu chủ yếu là món ăn, đơn hàng, tài khoản nhân viên.

A. Không có yêu cầu đặc biệt cho bản demo (dữ liệu thử, không dùng dữ liệu khách thật)
B. Phải tuân thủ quy định bảo vệ dữ liệu cá nhân của Việt Nam (Nghị định 13/2023/NĐ-CP) ngay từ bản demo
C. Phải đáp ứng yêu cầu hoá đơn điện tử
D. Chưa xác định
X. Other (please specify)

[Answer]: A. Không có yêu cầu đặc biệt cho bản demo (dữ liệu thử, không dùng dữ liệu khách thật)

## Q3. [Quản lý dự án] Ai sẽ xây và duy trì bản demo?

Bối cảnh: quyết định mức độ phức tạp chấp nhận được của kiến trúc và công cụ.

A. Chỉ bạn (cùng trợ lý AI)
B. 2–3 lập trình viên đã quen TypeScript và React
C. Nhóm lớn hơn hoặc nhiều nhóm
D. Chưa xác định
X. Other (please specify)

[Answer]: A. Chỉ bạn (cùng trợ lý AI)

## Q4. [Quản lý dự án] Có hạn chót hoặc giới hạn thời gian cho bản demo không?

A. Dưới 2 tuần
B. 2–4 tuần
C. 1–2 tháng
D. Không có hạn chót cố định
X. Other (please specify)

[Answer]: A. Dưới 2 tuần

## Q5. [Vận hành] Bản demo sẽ chạy ở đâu?

Bối cảnh: khách cần quét QR bằng điện thoại của mình, nên điện thoại phải truy cập được máy chủ. Môi trường local đã nằm trong yêu cầu; câu này hỏi về nơi chạy khi demo.

A. Chỉ trên máy local; điện thoại truy cập qua mạng LAN/Wi-Fi của quán hoặc một đường hầm (tunnel) tạm
B. Một máy chủ/VPS đơn có tên miền và HTTPS
C. Hạ tầng cloud (ví dụ AWS) có quy trình triển khai
D. Chưa xác định
X. Other (please specify)

[Answer]: X. hiện tại demo thông qua local. và https (sử dụng cloudflare dns tunnel -> cũng có thể xem như local ssl và domain xử lý bởi cloudflare)

## Q6. [Vận hành] Kiểm tra CI chạy trên nền tảng nào?

Bối cảnh: repo đang có remote trên GitHub.

A. GitHub Actions
B. GitLab CI
C. Nền tảng khác (vui lòng ghi rõ)
D. Chưa xác định
X. Other (please specify)

[Answer]: X. Hiện tại chưa cần thiết CI

## Q7. [Kiến trúc] Bun được dùng tới mức nào?

Bối cảnh: bạn đề xuất Bun workspaces. ElysiaJS chạy tốt nhất trên Bun; TanStack Start có thể chạy dưới Bun hoặc Node. Cần chốt để ghi giả định runtime.

A. Bun cho mọi thứ: workspaces, chạy API, chạy web, build và test
B. Bun cho workspaces, API và test; web (TanStack Start) chạy bằng Node nếu gặp vấn đề tương thích
C. Bun chỉ quản lý workspaces và package; runtime để chốt sau khi thử nghiệm
D. Chưa xác định
X. Other (please specify)

[Answer]: A. Bun cho mọi thứ: workspaces, chạy API, chạy web, build và test

## Q8. [Kiến trúc] Bản demo có cần chuẩn bị gì cho AI (Google ADK) không?

Bối cảnh: AI tư vấn nằm trong backlog, nhưng yêu cầu chỉ định Google ADK cho phần AI. Câu này hỏi có cần kiểm chứng khả thi từ bây giờ không.

A. Không — chỉ ghi nhận ràng buộc và rủi ro, làm khi tới mục AI trong backlog
B. Làm một thử nghiệm kỹ thuật nhỏ (spike) để chắc ADK chạy được cùng stack TypeScript, không đưa vào bản demo
C. Đưa một tính năng AI tối thiểu vào bản demo
D. Chưa xác định
X. Other (please specify)

[Answer]: X. AI hiện tại đưa vào ở màn chọn món để hỗ trợ tư vấn cho người dùng. dự kiến sẽ sử dụng deepseek api và ai studio api của google (ưu tiên deepseek và fallback về google api config bằng file .env). hiện tại chưa hỗ trợ embedding nhưng tương lai sẽ support embedding nên cần field để lưu vector. do số lượng sp lúc demo ít. nên tạm thời có thể đẩy toàn bộ sản phẩm món ăn đang bán vào context gửi cho agent.

## Q9. [Chủ sản phẩm] AI tư vấn có nằm trong bản demo đầu tiên không?

Bối cảnh: ở bước trước, AI tư vấn được xác nhận là nằm ngoài bản đầu (giữ trong backlog). Câu trả lời Q8 lại nói AI được đưa vào màn chọn món để tư vấn cho khách. Hai điều này mâu thuẫn, và câu trả lời sẽ thay đổi phạm vi bản demo dưới 2 tuần.

A. Có — đưa AI tư vấn vào bản demo ở màn chọn món; cập nhật lại phạm vi đã duyệt ở bước trước
B. Không — bản demo chỉ chuẩn bị nền (cấu hình nhà cung cấp AI, trường lưu vector); tính năng AI tư vấn vẫn trong backlog
C. Có, nhưng ưu tiên thấp nhất: chỉ làm nếu còn thời gian sau khi ca phục vụ chạy ổn
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Có — đưa AI tư vấn vào bản demo ở màn chọn món; cập nhật lại phạm vi đã duyệt ở bước trước

## Q10. [Chủ sản phẩm] Khi AI gợi ý món, khách có phải xác nhận trước khi món được thêm vào đơn không?

Bối cảnh: docs/brief.md nói AI hỗ trợ tư vấn đặt hàng hộ khách "có confirm"; mockup có nút "Confirm & Add". Chỉ áp dụng nếu AI nằm trong bản demo (Q9).

A. Có — AI chỉ gợi ý; khách bấm xác nhận thì món mới vào giỏ, rồi vẫn phải gửi đơn như bình thường
B. AI được thêm thẳng vào giỏ, khách vẫn phải xác nhận khi gửi đơn
C. Không áp dụng (AI không nằm trong bản demo)
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Có — AI chỉ gợi ý; khách bấm xác nhận thì món mới vào giỏ, rồi vẫn phải gửi đơn như bình thường

## Q11. [Vận hành] Có cần kiểm tra CI trong bản demo không?

Bối cảnh: yêu cầu ban đầu nói chuẩn bị nền repo, môi trường local và kiểm tra CI song song với làm rõ nghiệp vụ; câu trả lời Q6 nói hiện tại chưa cần CI.

A. Không cần CI — chỉ cần lệnh kiểm tra chạy được ở máy local (lint, type-check, test); CI để sau
B. Có workflow CI tối thiểu trên GitHub Actions chạy cùng các lệnh kiểm tra đó, nhưng không bắt buộc phải xanh mới được merge
C. Có CI đầy đủ và bắt buộc phải xanh trước khi merge
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. không cần kiểm tra CI

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Tích hợp: bản demo chạy độc lập, không tích hợp hệ thống nào (Q1)
- Pháp lý: không có yêu cầu đặc biệt; dùng dữ liệu thử (Q2)
- Đội ngũ: chỉ bạn cùng trợ lý AI (Q3); thời hạn dưới 2 tuần (Q4)
- Nơi chạy: máy local, truy cập HTTPS qua Cloudflare tunnel (tên miền và SSL do Cloudflare xử lý) (Q5)
- CI: không cần CI cho bản demo; không có kiểm tra CI (Q6, Q11)
- Runtime: Bun cho mọi thứ — workspaces, API, web, build, test (Q7)
- AI: đưa AI tư vấn vào bản demo ở màn chọn món — thay đổi phạm vi đã duyệt ở bước trước (Q9). Dùng DeepSeek API là chính, fallback sang Google AI Studio API, cấu hình bằng file .env; chưa có embedding nhưng cần trường lưu vector cho tương lai; tạm đưa toàn bộ món đang bán vào context gửi cho agent (Q8). AI chỉ gợi ý; khách bấm xác nhận thì món mới vào giỏ, rồi vẫn gửi đơn như bình thường (Q10)

- Looks correct
- Request changes

[Answer]: Looks correct
