# Kế hoạch hợp đồng và câu hỏi — Contract Design

Đầu vào:
- `unit-of-work.md`, `unit-of-work-dependency.md`: 8 Unit `service`, 10 cạnh phụ thuộc;
- `components.md`: 13 khối, ApiLayer, ràng buộc một tiến trình (ADR-011);
- `requirements.md`: NFR2 (≤ 2 giây), NFR3 (nối lại không mất, không trùng), NFR4 (gửi lặp không tạo trùng), NFR5, NFR6, NFR12.

## Những điều đã cố định, không hỏi lại

- Mọi Unit chạy trong **một tiến trình Bun, một file SQLite**. Ranh giới giữa các Unit nằm trong mã, không qua mạng.
- `packages/contracts` (TypeBox) là nơi giữ schema chung; web gọi server bằng **Eden Treaty** (Units Q3).
- Bên ngoài hệ thống chỉ có hai nhà cung cấp AI (DeepSeek, Google AI Studio) do U8 gọi ra, và Cloudflare tunnel (không có hợp đồng ở mức ứng dụng).

## Kế hoạch

Bốn loại hợp đồng sẽ được viết:
1. **HTTP giữa web và server** (OpenAPI), nhóm theo Unit cung cấp.
2. **Sự kiện SSE** server → trình duyệt (AsyncAPI): kênh, tên sự kiện, payload, epoch và số thứ tự.
3. **Giao diện trong tiến trình giữa các khối** (shared schema): hàm công khai của khối, `tx`, `actor`, sự kiện trên bus. Mỗi cạnh trong đồ thị Unit là một hợp đồng.
4. **Hợp đồng ra ngoài** với nhà cung cấp AI (đầu ra có cấu trúc, thời hạn chờ, chuyển dự phòng).

## Q1. [Hợp đồng] HTTP API có phục vụ ai ngoài web app của mình không?

A. **Chỉ web app của mình dùng.** Hợp đồng là kiểu TypeBox trong `packages/contracts`, Eden Treaty suy ra kiểu ở web. Có thêm trang tài liệu OpenAPI tự sinh (plugin của Elysia) chỉ để xem khi phát triển, tắt khi chạy demo.
B. **Coi như API công khai:** viết OpenAPI làm chuẩn, có tiền tố `/api/v1`, để sau này app khác hay đối tác dùng được.
C. **Chỉ web app dùng, không sinh tài liệu OpenAPI.**
X. Other (please specify)

[Answer]: A. Chỉ web app

## Q2. [Hợp đồng] Các khối trong cùng tiến trình nói chuyện với nhau thế nào?

A. **Lệnh gọi hàm đồng bộ + sự kiện sau commit:**
   - thao tác cần cùng transaction (gửi đơn, checkout, hủy) gọi hàm công khai của khối kia và truyền `tx`;
   - thông báo "đã xảy ra" (để Realtime, Recommendations biết) đi qua bus sự kiện, phát sau khi transaction ngoài cùng commit (ADR-011).
B. **Chỉ dùng sự kiện:** mọi giao tiếp giữa các khối qua bus, kể cả lệnh.
C. **Chỉ gọi hàm:** không có bus; Realtime được gọi trực tiếp sau commit.
X. Other (please specify)

[Answer]: A. Gọi hàm + sự kiện

## Q3. [Hợp đồng] Thay đổi hợp đồng thì làm thế nào?

A. **Không đánh phiên bản HTTP** (web và server luôn build và chạy cùng một commit). Riêng **sự kiện SSE chỉ thêm, không sửa hay xóa trường** trong demo, vì điện thoại có thể đang mở trang cũ; khi server khởi động lại với epoch mới thì trang tự tải lại.
B. **Đánh phiên bản cả HTTP (`/v1`) và sự kiện (`type@v1`)**.
C. **Không có quy tắc gì**, đổi tự do vì là demo.
X. Other (please specify)

[Answer]: A. Không version

## Q4. [Hợp đồng] Lỗi, thời hạn chờ và gửi lại ở ranh giới HTTP xử lý thế nào?

A. **Một dạng lỗi chung + gửi lại an toàn:**
   - lỗi trả `{ code, message, details? }`; `code` cố định (ví dụ `SESSION_CLOSED`, `CART_CHANGED`, `FORBIDDEN`), `message` là chuỗi tiếng Anh hiện được ngay cho người dùng;
   - các thao tác ghi quan trọng (gửi đơn, checkout, thêm món) nhận khóa `Idempotency-Key` do trình duyệt sinh; gửi lại cùng khóa trả cùng kết quả (NFR4);
   - trình duyệt tự gửi lại tối đa 2 lần khi lỗi mạng hoặc 5xx, không gửi lại khi 4xx; thời hạn chờ mỗi yêu cầu 10 giây.
B. **Như A nhưng không tự gửi lại**, người dùng bấm lại.
C. **Dùng mã HTTP thuần**, không có `code` riêng.
X. Other (please specify)

[Answer]: A. Lỗi chung + tự gửi lại

## Consolidated Summary Confirmation

**Phạm vi (Q1).** HTTP API chỉ phục vụ web app của mình:
- Kiểu request, response và sự kiện nằm ở `packages/contracts` (TypeBox); web gọi bằng Eden Treaty.
- Trang tài liệu OpenAPI tự sinh chỉ bật khi phát triển, tắt khi chạy demo.
- Bên ngoài chỉ có hợp đồng ra hai nhà cung cấp AI (U8 gọi ra).

**Giữa các khối (Q2).**
- Thao tác cần chung transaction (gửi đơn, hủy, checkout) gọi hàm công khai của khối kia và truyền `tx`, `actor`.
- Thông báo "đã xảy ra" đi qua bus sự kiện, phát sau khi transaction ngoài cùng commit; Realtime chuyển thành sự kiện SSE.
- Mỗi cạnh trong đồ thị Unit sẽ có một hợp đồng ghi rõ hàm, sự kiện và Unit sở hữu.

**Đổi hợp đồng (Q3).**
- Không đánh phiên bản HTTP; web và server luôn chạy cùng một commit.
- Sự kiện SSE chỉ được thêm trường, không sửa hay xóa; server khởi động lại thì epoch mới, trang tự tải lại.

**Lỗi và gửi lại (Q4).**
- Lỗi trả `{ code, message, details? }`; `code` cố định (ví dụ `SESSION_CLOSED`, `CART_CHANGED`, `FORBIDDEN`), `message` là câu tiếng Anh hiện ngay cho người dùng.
- Gửi đơn, checkout, thêm món nhận `Idempotency-Key`; gửi lại cùng khóa trả cùng kết quả (NFR4).
- Trình duyệt tự gửi lại tối đa 2 lần khi lỗi mạng hoặc 5xx, không gửi lại khi 4xx; chờ tối đa 10 giây mỗi yêu cầu.

- Looks correct
- Request changes

[Answer]: Looks correct
