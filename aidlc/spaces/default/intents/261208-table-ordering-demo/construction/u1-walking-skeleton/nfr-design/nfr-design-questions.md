# NFR Design — U1 `u1-walking-skeleton` — câu hỏi

Đầu vào:
- Sáu tệp yêu cầu ở `nfr-requirements/` (NFR1.1–NFR16.1);
- `functional-spec.md`;
- `contract-summary.md` (Idempotency, SSE);
- `components.md`.

## Những điều đã cố định, không hỏi lại

- **Một tiến trình, một file SQLite.** WAL + `synchronous=FULL`, ghi qua một kết nối (NFR8.4, NFR14.1).
- **Idempotency** do ApiLayer giữ. Transaction ngoài cùng, nghiệp vụ trong savepoint, lưu 24 giờ (contract).
- **Sự kiện phát sau commit ngoài cùng**, có `epoch` và `seq` theo kênh (BR7.1, BR7.3).
- **Giới hạn đăng nhập** theo tên đăng nhập, đếm trong bộ nhớ (NFR6.5).
- **Log** là JSON ra stdout, lọc khóa nhạy cảm (NFR14.4, NFR7.3).

## Q1. [Độ tin cậy] Transaction ghi bắt đầu thế nào để phép kiểm "phiên còn mở" và lệnh ghi không bị checkout chen giữa (NFR5.1)?

A. **`BEGIN IMMEDIATE` cho mọi transaction ghi:** lấy khóa ghi ngay từ đầu, nên checkout và lệnh ghi của khách chạy lần lượt. Đơn giản, đủ nhanh ở quy mô demo.
B. **`BEGIN` thường, kèm cập nhật có điều kiện:** mọi lệnh ghi thêm điều kiện `session.status = 'open'` và kiểm số dòng bị ảnh hưởng. Ít khóa hơn nhưng phải nhớ thêm điều kiện ở mọi chỗ.
X. Other (please specify)

[Answer]: A. BEGIN IMMEDIATE cho mọi transaction ghi

## Q2. [Độ tin cậy] Khi nối lại SSE, client lấy phần đã lỡ bằng cách nào (NFR3.1, NFR3.2)?

A. **Chỉ dùng ảnh chụp:** mở luồng, đệm sự kiện, gọi `GET` snapshot, bỏ sự kiện có `seq` ≤ `seq` trong ảnh chụp. Máy chủ không giữ lịch sử sự kiện. Đúng như BR7.3.
B. **Phát lại từ máy chủ:** máy chủ giữ 200 sự kiện gần nhất mỗi kênh và phát lại theo `Last-Event-ID`; hết lịch sử thì mới dùng ảnh chụp. Nối lại nhanh hơn, phức tạp hơn.
X. Other (please specify)

[Answer]: A. Chỉ dùng ảnh chụp

## Q3. [Bảo mật] Bước quét bí mật trong `bun run verify` làm bằng gì (NFR7.1, NFR7.2)?

A. **Script Bun tự viết:** đọc giá trị các biến bí mật trong `.env`, tìm trong thư mục build và các file đã stage. Không cần công cụ ngoài; chỉ bắt được giá trị đang có trong `.env`.
B. **gitleaks:** công cụ quét bí mật theo mẫu, bắt được cả khóa không có trong `.env`. Phải cài thêm công cụ ngoài Bun.
C. **Cả hai:** script Bun cho thư mục build, gitleaks cho các file đã stage.
X. Other (please specify)

[Answer]: A. Script Bun tự viết

## Q4. [Quan sát] Có cần route kiểm tra sức khỏe không?

A. **Có, `GET /health`:** công khai, trả `{ status, db, uptimeSeconds, sseConnections }`, không trả bí mật. Dùng để kiểm sau khi khởi động lại và qua tunnel.
B. **Không:** xem log là đủ.
X. Other (please specify)

[Answer]: A. Có, GET /health

## Consolidated Summary Confirmation

Không có câu trả lời mơ hồ hay mâu thuẫn.

- **Transaction (Q1 A):** mọi transaction ghi mở bằng `BEGIN IMMEDIATE`, nên checkout và lệnh ghi của khách chạy lần lượt; phép kiểm phiên mở nằm trong transaction (NFR5.1).
- **Nối lại SSE (Q2 A):** chỉ dùng ảnh chụp; máy chủ không giữ lịch sử sự kiện. Client mở luồng, đệm, lấy snapshot, bỏ sự kiện có `seq` cũ; `epoch` khác thì tải lại.
- **Quét bí mật (Q3 A):** script Bun trong `bun run verify` tìm giá trị bí mật của `.env` trong thư mục build và các file đã stage; thấy thì lệnh đỏ.
- **Sức khỏe (Q4 A):** `GET /health` công khai, trả `{ status, db, uptimeSeconds, sseConnections }`, không có bí mật.

- Looks correct
- Request changes

[Answer]: Looks correct
