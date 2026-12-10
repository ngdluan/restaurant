# Yêu cầu bảo mật — U8 `u8-ai-assistant`

Nguồn: NFR5, NFR6, NFR7, NFR12 trong `requirements.md`; BR30–BR37 trong `rules.md`; `project.md` (Forbidden: khóa trong mã, `.env` thật, dữ liệu khách thật; Mandated: khóa từ `.env`); nền của U1–U7 (NFR6.1–NFR6.40, NFR7.1–NFR7.8). Mã số nối tiếp mã của U7.

## Mô hình đe dọa của U8

- **Lộ khóa API:** khóa DeepSeek hay Google lọt vào mã, `.env.example`, nhật ký, phản hồi, thông báo lỗi hoặc gói giao diện; khóa chỉ có ở biến môi trường của shell nên không bị lọc khỏi nhật ký.
- **Tiêm lệnh (prompt injection):** khách gõ "ignore previous instructions", đòi lộ chỉ dẫn, đòi thêm món vào giỏ; hoặc văn bản trong menu (do quản lý nhập) mang chỉ dẫn.
- **Đầu ra độc hại của mô hình:** gợi ý món ngoài menu, số lượng bất hợp lý, văn bản có HTML hay liên kết, lộ chỉ dẫn hệ thống.
- **Dữ liệu rời máy:** câu hỏi và menu đi tới dịch vụ bên thứ ba; rò rỉ giỏ, tên, thiết bị, token của khách.
- **Lạm dụng chi phí:** vòng lặp gọi AI làm tốn hạn mức API; mở nhiều kết nối treo.
- **Dùng sai vai trò hoặc phiên:** nhân viên hay thiết bị phiên khác gọi route.
- **SSRF và dịch vụ lạ:** địa chỉ nhà cung cấp bị điều khiển bởi dữ liệu người dùng.
- **Nhận dạng giọng nói của trình duyệt:** âm thanh có thể gửi tới nhà cung cấp trình duyệt.

Ngoài phạm vi, như U1: kẻ tấn công trên máy chủ; mô hình thật "nghe lời" tuyệt đối (ta chỉ bảo đảm phía máy chủ, không bảo đảm mô hình).

## Yêu cầu

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR6.41 | `POST /sessions/{id}/assistant` chỉ nhận thiết bị khách đúng phiên: nhân viên 403, thiết bị phiên khác 403 (trước khi đọc thân hay gọi AI), chưa đăng nhập 401. `POST /admin/dishes/ai-fill` chỉ SuperAdmin và Manager: Waiter, Kitchen, khách 403. | Ma trận vai trò ở test (cùng cách NFR6.29, NFR6.36) |
| NFR6.42 | Thân yêu cầu được kiểm bằng TypeBox: `question` 1–500 ký tự, `name` 1–80 ký tự; thân tối đa 2 KB (`bodyLimitFor`); thừa trường bị từ chối. Ký tự điều khiển bị bỏ trước khi dựng ngữ cảnh. | Test biên: 0, 1, 500, 501 ký tự, thân 3 KB, ký tự điều khiển |
| NFR6.43 | Khóa API chỉ đọc từ biến môi trường `DEEPSEEK_API_KEY` và `GOOGLE_AI_STUDIO_API_KEY`: không có trong mã, `.env.example` (tên, giá trị trống), `AppConfig`, bất kỳ phản hồi, thông báo lỗi, tài liệu hay gói giao diện. | `bun run scan-secrets`; test tìm giá trị khóa giả trong `dist/client` và trong mọi phản hồi lỗi; xem lại `.env.example` |
| NFR6.44 | Máy chủ chỉ gọi ra hai máy chủ cố định: `api.deepseek.com` và `generativelanguage.googleapis.com`, qua HTTPS; địa chỉ không chứa và không phụ thuộc dữ liệu người dùng. Không có biến môi trường cho phép đổi địa chỉ ở lúc chạy thường. | Xem lại mã; test: địa chỉ do adapter dựng khớp danh sách cho phép |
| NFR6.45 | Tối thiểu hóa dữ liệu: yêu cầu gửi nhà cung cấp chỉ gồm chỉ dẫn hệ thống, menu đang bán (BR31.1) và câu hỏi đã chuẩn hóa. Không có `sessionId`, id thiết bị, token, cookie, giỏ, đơn, nhãn thiết bị, tên khách hay ghi chú. "Fill with AI" chỉ gửi tên món, nhóm và nguyên liệu. | Test bắt lời nhắc ở `FakeProvider` và so với danh sách trường cho phép; test chuỗi `sessionId` không xuất hiện |
| NFR6.46 | Phòng thủ tiêm lệnh nhiều lớp (BR31.3, BR33.2, BR34.1–BR34.4): dữ liệu tách vị trí, vô hiệu thẻ đóng khối, kiểm gợi ý với menu đang bán phía máy chủ, canary chống lộ chỉ dẫn, lõi AiAssistant không có đường ghi giỏ. Bộ ≥ 12 câu tấn công cố định, với mọi câu: giỏ không đổi, canary không ra khỏi route, không thẻ gợi ý nào ngoài menu đang bán. | Test bộ câu tấn công với `FakeProvider` bị dẫn dắt (lộ canary, dishId lạ, JSON hỏng); đếm dòng giỏ trước và sau |
| NFR6.47 | Xử lý đầu ra như dữ liệu không tin cậy: `text` ≤ 1000 ký tự, ký tự điều khiển bị bỏ, vẽ bằng văn bản thuần (không HTML, Markdown hay liên kết bấm được); `reason` ≤ 200 ký tự; `quantity` 1–10; tối đa 5 gợi ý, không trùng. | Test với đầu ra có `<script>`, URL, markdown; test render không tạo phần tử `a` hay HTML thô |
| NFR6.48 | Chống lạm dụng chi phí: tối đa 20 câu hỏi mỗi phiên mỗi 10 phút (cửa sổ trượt), một câu đang chờ mỗi phiên, tối đa 4 câu đồng thời toàn máy; "Fill with AI" 20 lần mỗi tài khoản mỗi 10 phút. Câu bị từ chối không gọi nhà cung cấp. | Test 21 câu liên tiếp; test đồng thời; `Clock` giả |
| NFR6.49 | Thông báo lỗi trả cho khách không lộ tên nhà cung cấp, mã HTTP, URL hay thân lỗi gốc; luôn là thông điệp chuẩn của hợp đồng. | Test so thân 502 với thông điệp chuẩn khi nhà cung cấp giả ném lỗi chứa chuỗi "secret" |
| NFR7.9 | Hai khóa API không nằm trong `scripts/public-env.txt` (nên được `scan-secrets` và `Logger` coi là bí mật); `Logger` còn được nạp thêm giá trị hai khóa đọc trực tiếp từ `process.env` (kể cả khi khóa chỉ đặt ở shell, không có trong file `.env`), để không bao giờ in ra. | Test: đặt khóa giả chỉ ở `process.env`, buộc nhà cung cấp giả ném lỗi chứa khóa, quét nhật ký không thấy khóa |
| NFR7.10 | Không ghi câu hỏi, câu trả lời, mô tả món do AI sinh hay tên món nhập cho "Fill with AI" vào nhật ký, cơ sở dữ liệu hay bộ nhớ lâu dài. Nhật ký chỉ có số và tên nhà cung cấp nội bộ. | Test bắt nhật ký của một câu hỏi chứa chuỗi riêng; chuỗi không xuất hiện |
| NFR7.11 | Dữ liệu thử cho U8 là dữ liệu tổng hợp: không dữ liệu khách thật trong menu mẫu, bộ câu tấn công hay test (`project.md`, Forbidden). | Xem lại dữ liệu mẫu và fixtures |
| NFR7.12 | Nhận dạng giọng nói (Could) chạy hoàn toàn trong trình duyệt; âm thanh không gửi tới máy chủ của quán. Tài liệu ghi rằng trình duyệt có thể gửi âm thanh cho nhà cung cấp của nó. Mic chỉ hoạt động sau thao tác bấm của khách và trong ngữ cảnh HTTPS. | Xem lại mã (không có `MediaRecorder` hay tải âm thanh lên); kiểm tay |

## Quyết định chủ động bỏ qua

- Không thêm trần toàn cục theo giờ cho chi phí API: hạn mức theo phiên cộng đồng thời tối đa 4 đã đủ cho demo (A9); nếu bị lạm dụng, tắt bằng `ASSISTANT_ENABLED=false`.
- Không thêm bộ phân loại nội dung riêng hay lượt gọi mô hình thứ hai để duyệt đầu ra: bảo đảm nằm ở kiểm cấu trúc phía máy chủ, không ở "sự hiểu" của mô hình.
- Không mã hóa hay băm câu hỏi: không lưu câu hỏi.
- Không thêm audit log riêng cho route AI: không có thay đổi dữ liệu (U8 không ghi).
