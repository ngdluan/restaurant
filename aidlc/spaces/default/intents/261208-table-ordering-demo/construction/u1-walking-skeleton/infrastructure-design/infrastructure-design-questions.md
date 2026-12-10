# Infrastructure Design — U1 `u1-walking-skeleton` — câu hỏi

Đầu vào:
- `nfr-design/` của U1, gồm `logical-components.md`, `security-design.md` và `reliability-design.md`;
- `components.md`;
- `contract-summary.md`;
- `functional-spec.md`.

## Những điều đã cố định, không hỏi lại

- **Không có cloud, staging hay production.** Mọi thứ chạy trên máy của người làm từ nhánh `claude` (team.md).
- **Một tiến trình máy chủ, một file SQLite** (`data/app.db`), sao lưu vào `backups/` trước migration.
- **HTTPS cho điện thoại** qua Cloudflare tunnel; cookie đặt `Secure`.
- **Không có CI.** `bun run verify` chạy local trước mỗi commit.
- **Bí mật** nằm trong `.env`; chỉ commit `.env.example`.

## Q1. [Mạng] Dùng loại Cloudflare tunnel nào?

A. **Named tunnel với tên miền của bạn:** URL cố định (ví dụ `demo.<tên miền>`), nên `ALLOWED_ORIGINS` và mã QR không đổi giữa các lần chạy. Cần tài khoản Cloudflare và một tên miền quản lý trên Cloudflare.
B. **Quick tunnel (`cloudflared tunnel --url`):** không cần tài khoản hay tên miền. URL `*.trycloudflare.com` đổi mỗi lần chạy, nên script khởi động phải đọc URL mới và ghi vào `ALLOWED_ORIGINS`.
C. **Thử bằng B trước, chuyển sang A khi xác nhận lát cắt** (Bolt 4).
X. Other (please specify)

[Answer]: C. Thử bằng B trước, chuyển sang A khi xác nhận lát cắt

## Q2. [Triển khai] Giao diện web được phục vụ thế nào khi chạy demo?

A. **Một cổng:** build TanStack Start, máy chủ Elysia phục vụ cả API, SSE và giao diện trên cùng cổng. Cùng origin nên cookie và kiểm `Origin` đơn giản; tunnel chỉ trỏ một cổng.
B. **Hai tiến trình:** TanStack Start chạy server riêng, chuyển tiếp `/api` sang Elysia. Gần với cách dev, nhưng thêm một tiến trình và một chặng proxy cho SSE.
X. Other (please specify)

[Answer]: A. Một cổng

## Q3. [Vận hành] Khởi động và giữ tiến trình chạy thế nào?

A. **Một lệnh `bun run demo`:** chạy migration (kèm sao lưu), khởi động máy chủ và `cloudflared` trong cùng terminal, rồi in URL và trạng thái `/health`. Dừng bằng Ctrl+C. Không tự khởi động lại.
B. **Như A, thêm tự khởi động lại máy chủ khi bị dừng** (vòng lặp trong script, tối đa 3 lần mỗi phút).
C. **Chạy bằng launchd của macOS:** tự chạy khi mở máy và tự khởi động lại. Phức tạp hơn với một bản demo.
X. Other (please specify)

[Answer]: A. Một lệnh `bun run demo`

## Q1.1. [Mạng] Câu hỏi bổ sung: quick tunnel không hỗ trợ SSE

Review lần 1 phát hiện, và tài liệu Cloudflare xác nhận ("Quick Tunnels do not support Server-Sent Events (SSE)", trang Quick Tunnels, cập nhật 2026-12-03), rằng quick tunnel không chạy được SSE và giới hạn 200 yêu cầu đồng thời. Lát cắt U1 và spike S4 đều cần SSE trên điện thoại, nên câu trả lời Q1 C không dùng được cho Bolt 0–3.

A. **Named tunnel ngay từ Bolt 0:** bạn chuẩn bị tài khoản Cloudflare và một tên miền trên Cloudflare trước spike S4. URL cố định, nên `ALLOWED_ORIGINS` và mã QR không đổi giữa các lần chạy. Trước khi có tunnel, chỉ thử trên máy tính qua `localhost`.
B. **Dịch vụ tunnel khác có hỗ trợ SSE** (ví dụ ngrok): đổi lựa chọn Cloudflare trong stack, và phải kiểm lại giới hạn của dịch vụ đó ở spike S4.
X. Other (please specify)

[Answer]: A. Named tunnel ngay từ Bolt 0

## Consolidated Summary Confirmation

Không có câu trả lời mơ hồ hay mâu thuẫn. Có một ràng buộc rút ra từ câu trả lời: Q2 A phụ thuộc vào kết quả spike S1 (TanStack Start chạy trên Bun). Nếu S1 không đạt, phương án dự phòng của S1 sẽ quyết định cách phục vụ giao diện.

- **Tunnel (Q1.1 A, thay cho Q1 C):**
  - Quick tunnel không hỗ trợ SSE, nên dùng named tunnel với URL cố định ngay từ spike S4 (Bolt 0).
  - Bạn chuẩn bị tài khoản Cloudflare và một tên miền trên Cloudflare trước S4.
  - Trước khi có tunnel, chỉ thử trên máy tính qua `localhost`.
  - URL cố định nằm trong `PUBLIC_BASE_URL`, dùng để dựng link QR và thêm vào `ALLOWED_ORIGINS`.
- **Một cổng (Q2 A):** Elysia phục vụ API, SSE và giao diện đã build của TanStack Start trên cùng cổng, nên cùng origin. Khi dev, giao diện có thể chạy chế độ dev riêng.
- **Khởi động (Q3 A):** `bun run demo` lần lượt:
  1. kiểm `.env`;
  2. chạy migration kèm sao lưu;
  3. khởi động máy chủ và `cloudflared` trong cùng terminal;
  4. in URL và kết quả `/health`.
  Dừng bằng Ctrl+C; máy chủ không tự khởi động lại.

- Looks correct
- Request changes

[Answer]: Looks correct
