# Thiết kế hiệu năng — U1 `u1-walking-skeleton`

Nguồn: `performance-requirements.md` (NFR2.1–NFR2.4, NFR3.1, NFR8.1); luồng realtime trong `functional-spec.md`; AsyncAPI trong `contract-summary.md`; câu trả lời Q2 trong `nfr-design-questions.md`.

## Ngân sách thời gian

| Đường đi | Mục tiêu | Phân bổ |
|---|---|---|
| API thường (NFR2.2) | ≤ 300 ms p95 tại máy chủ | Chuỗi ApiLayer < 5 ms; transaction SQLite < 50 ms; dựng JSON < 5 ms. Phần còn lại là dư. |
| Đăng nhập (NFR2.4) | ≤ 1 s p95 | argon2id mặc định của Bun khoảng vài chục tới vài trăm ms; đo ở Build and Test, chỉnh tham số nếu vượt |
| Realtime (NFR2.1) | ≤ 2 s p95 từ lúc bấm tới màn khác | API ≤ 300 ms + phát sau commit < 10 ms + mạng qua tunnel; còn dư hơn 1 s |
| Nối lại (NFR3.1) | ≤ 5 s từ lúc luồng mở lại | Một `GET` snapshot của kênh ≤ 300 ms + áp dụng ở client |

## Cách đạt

- **Không cache:** ở quy mô NFR8, mọi truy vấn đọc trực tiếp SQLite qua kết nối trong tiến trình; cache chỉ làm thêm đường sai lệch dữ liệu.
- **Chỉ mục:** `OrderItem(sessionId)`, `ItemProgress(status, statusChangedAt)`, `TableSession(tableId, status)`, `JoinCode(codeHash)`, khóa chính `IdempotencyRecord(actorKind, actorId, method, routeTemplate, key)` và chỉ mục `IdempotencyRecord(createdAt)`, `StaffSession(tokenHash)`, `GuestDevice(tokenHash)`.
- **Phát sự kiện ngay sau commit**, không gom lô (BR7.5). Realtime giữ `Map<kênh, Set<luồng>>`, ghi trực tiếp ra từng luồng.
- **Client SSE dùng `EventSource`.** Heartbeat là sự kiện có tên `event: ping` (dữ liệu rỗng, không có `id`, không tăng `seq`), gửi mỗi 15 giây (NFR2.3).
  - Dòng chú thích SSE (`: ping`) không dùng được, vì `EventSource` không báo chú thích lên mã.
  - Client đặt hẹn giờ 30 giây và đặt lại khi nhận bất kỳ sự kiện nào, kể cả `ping`. Hết giờ thì coi là mất kết nối.
- **Client tự quản việc nối lại:** khi `EventSource` báo `error` hoặc hẹn giờ hết, client gọi `close()` để tắt cơ chế tự nối lại của trình duyệt, rồi tự tạo luồng mới theo lịch bên dưới. Nhờ vậy chỉ có một nơi quyết định thời điểm nối lại.
- **Nối lại nhanh (Q2 A):** client nghe sự kiện `online` và `visibilitychange`, nối lại ngay. Nếu không có tín hiệu nào, backoff 1, 2, 4, 8, rồi 10 giây. Sau khi luồng mở: đệm sự kiện → `GET` snapshot → bỏ sự kiện có `seq` ≤ seq trong ảnh chụp → áp dụng phần còn lại.
- **Dừng nối lại:** nếu máy chủ trả 409 `SESSION_CLOSED` khi mở luồng, hoặc client đã nhận `session.closed`, client không nối lại nữa và chuyển sang màn "Session closed". 401 hoặc 403 cũng dừng nối lại và đưa về màn đăng nhập hoặc màn quét QR.
- **Không phát lại từ máy chủ:** máy chủ không giữ lịch sử sự kiện; ảnh chụp là nguồn đúng duy nhất khi nối lại (Q2 A).

## Đo

- Mỗi dòng log yêu cầu có `durationMs`; script `scripts/latency-report.ts` đọc log của một lượt chạy và in p95 theo route (NFR2.2, NFR2.4).
- NFR2.1 đo bằng test đầu-cuối: ghi thời điểm gửi thao tác và thời điểm client khác nhận sự kiện.
