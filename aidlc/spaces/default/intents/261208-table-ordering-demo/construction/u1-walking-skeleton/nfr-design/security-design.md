# Thiết kế bảo mật — U1 `u1-walking-skeleton`

Nguồn:
- `security-requirements.md` (NFR5.1, NFR6.1–NFR6.9, NFR7.1, NFR7.2);
- luồng UC1–UC10 trong `functional-spec.md`;
- `x-roles` và phong bì lỗi trong `contract-summary.md`;
- ApiLayer trong `components.md`;
- câu trả lời Q1, Q3 trong `nfr-design-questions.md`.

## Chuỗi xử lý một yêu cầu ở ApiLayer

Mọi yêu cầu HTTP đi qua các bước sau, theo đúng thứ tự. Bước nào từ chối thì dừng ở đó.

1. **Giới hạn thân:** quá 64 KB trả 413 (NFR6.7). Đặt bằng `maxRequestBodySize` của `Bun.serve` (Elysia cho truyền qua `serve`); Code Generation tra tài liệu hiện hành và có test xác nhận.
2. **Header bảo mật** gắn vào mọi phản hồi: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY` (NFR6.8).
3. **Kiểm origin cho thao tác ghi:** với `POST`/`PATCH`/`DELETE` (NFR6.8):
   - `Origin` phải nằm trong `ALLOWED_ORIGINS` của `.env`. Đây là danh sách cách nhau bằng dấu phẩy, gồm URL tunnel và `http://localhost:<cổng>`;
   - thiếu `Origin` thì dùng `Sec-Fetch-Site`: chỉ nhận `same-origin`;
   - thiếu cả hai thì trả 403 `FORBIDDEN`. Test và script đặt header `Origin` tường minh;
   - dùng named tunnel để URL không đổi giữa các lần chạy. Nếu dùng quick tunnel thì cập nhật `ALLOWED_ORIGINS` mỗi lần chạy.
4. **Xác thực:**
   - nhân viên: cookie `staff_session` → băm SHA-256 → tra StaffSession còn hạn và chưa thu hồi → đọc lại StaffAccount và vai trò (NFR6.1, NFR6.4);
   - khách: cookie `guest_device` → băm → tra GuestDevice có `leftAt` rỗng (NFR6.2).
5. **Kiểm quyền thô** theo bảng `x-roles` sinh từ contract: sai vai trò trả 403, chưa xác thực trả 401 (NFR6.1).
6. **Kiểm schema đầu vào** bằng schema của Elysia sinh từ contract; vi phạm trả 400 `VALIDATION_FAILED` (NFR6.6).
7. **Idempotency, rồi gọi khối nghiệp vụ** trong transaction `BEGIN IMMEDIATE`. Khối nghiệp vụ kiểm vai trò × trạng thái và phiên còn mở (NFR5.1).

## Token và băm

| Thứ | Sinh | Lưu |
|---|---|---|
| `staff_session`, `guest_device` | 32 byte từ `crypto.getRandomValues`, mã base64url | Chỉ băm SHA-256 (NFR6.7) |
| Mã QR | 16 byte (128 bit) từ `crypto.getRandomValues` | Chỉ băm SHA-256, kèm `expiresAt`, `usedAt`, `invalidatedAt` (NFR6.3) |
| Mật khẩu | Người dùng nhập, 8–128 ký tự | `Bun.password.hash` với argon2id, tham số mặc định của Bun (NFR6.4) |

Token ngẫu nhiên đủ dài nên dùng SHA-256 là đủ; chỉ mật khẩu cần thuật toán chậm.

Cookie đặt `HttpOnly; Secure; SameSite=Lax; Path=/`:
- `staff_session` có `Max-Age` 12 giờ;
- `guest_device` có `Max-Age` 24 giờ, đủ cho một ca; máy chủ vẫn là bên quyết định hiệu lực.

Đăng xuất đặt `revokedAt` cho StaffSession và xóa cookie. `reset-password` thu hồi mọi StaffSession của tài khoản (BR2.3).

Chrome và Firefox coi `http://localhost` là ngữ cảnh an toàn nên vẫn nhận cookie `Secure`; Safari và địa chỉ LAN dạng `http://192.168…` thì không. Vì vậy:
- điện thoại luôn vào qua tunnel HTTPS;
- khi tunnel rớt, chỉ máy tính chạy máy chủ dùng được (qua `localhost`). Xem `logical-components.md`.

## Chặn thao tác sau checkout (NFR5.1, Q1 A)

- Mọi transaction ghi mở bằng `BEGIN IMMEDIATE`, nên SQLite cho đúng một transaction ghi chạy tại một thời điểm.
- Lệnh ghi của khách đọc `TableSession.status` **bên trong** transaction, trước khi ghi.
- Checkout đóng phiên trong transaction của nó.
- Hai transaction không chồng lên nhau, nên lệnh ghi tới sau checkout luôn thấy `closed` và trả `SESSION_CLOSED`.

```ts
// minh họa
db.transaction(() => {
  const s = sessions.getForWrite(tx, sessionId); // trong BEGIN IMMEDIATE
  if (s.status !== "open") throw domainError("SESSION_CLOSED");
  cart.addLine(tx, ...);
}).immediate();
```

## Thu hồi luồng SSE (NFR6.9)

- **Checkout:** Realtime nhận `session.closed`, gửi sự kiện đó rồi đóng mọi luồng của thiết bị khách trên kênh `session:<id>`. Mở lại bị từ chối bằng 409 `SESSION_CLOSED` theo phong bì lỗi. Contract chưa ghi mã này cho route SSE; xem `memory.md`.
- **Nhân viên:** mỗi lần gửi heartbeat (15 giây), Realtime kiểm lại `expiresAt` của StaffSession; hết hạn thì đóng luồng.

## Giới hạn đăng nhập (NFR6.5)

- `Map<username, { failures: number[], lockedUntil }>` trong bộ nhớ, tối đa 10.000 mục.
- Đếm cả tên đăng nhập không tồn tại, để phản hồi không lộ tên nào có thật.
- Dọn định kỳ mỗi phút: xóa mục không có lần sai nào trong 1 phút và không còn khóa.
- Khi đầy, chỉ bỏ mục **không** đang khóa, cũ nhất trước. Nếu mọi mục đều đang khóa thì từ chối đăng nhập mới bằng `WRONG_CREDENTIALS` tới lần dọn kế tiếp; trường hợp này chỉ xảy ra khi bị tấn công.
- Sai 5 lần trong 1 phút thì `lockedUntil = now + 60 s`. Trong lúc khóa, không kiểm mật khẩu và vẫn trả `WRONG_CREDENTIALS` như thường.

## Bí mật (NFR7.1, NFR7.2, Q3 A)

- `config.ts` đọc biến môi trường khi khởi động bằng một schema. Thiếu biến bắt buộc thì dừng và in tên biến, không in giá trị.
- Chỉ `apps/server` import `config.ts`. Gói giao diện không có đường import tới nó; Biome cấm import chéo.
- `scripts/scan-secrets.ts` chạy cuối `bun run verify`:
  1. đọc **mọi** biến trong `.env`, trừ danh sách biến công khai trong `scripts/public-env.txt` (ví dụ `PORT`, `ALLOWED_ORIGINS`). Bỏ qua giá trị rỗng hoặc ngắn hơn 8 ký tự;
  2. tìm các giá trị đó trong thư mục build của web;
  3. tìm các giá trị đó trong nội dung file đã stage, đọc từ index (`git show :<path>`), và trong các file thay đổi chưa stage (`git diff --name-only`);
  4. báo lỗi nếu `.env` có trong danh sách đã stage, hoặc nếu `git check-ignore .env` không xác nhận `.env` bị bỏ qua;
  5. thấy vi phạm thì in tên file và tên biến (không in giá trị), rồi thoát với mã 1.

## Hiển thị an toàn (NFR6.6)

- Ghi chú món và tên phiên được React hiển thị dạng chữ thuần.
- Không dùng chèn HTML thô (`dangerouslySetInnerHTML`); Biome bật quy tắc cấm.
