# Thiết kế độ tin cậy — U1 `u1-walking-skeleton`

Nguồn: `reliability-requirements.md` (NFR1.1, NFR3.2, NFR4.1, NFR4.2, NFR14.1–NFR14.3, NFR16.1); edge case trong `functional-spec.md`; Idempotency và AsyncAPI trong `contract-summary.md`; câu trả lời Q1, Q2, Q4 trong `nfr-design-questions.md`.

## Transaction và idempotency (NFR4.1, NFR4.2)

Thiết kế theo đúng mục Idempotency (R-02, R-09, R-10) của `contract-summary.md`.

- **Khóa chính** của `IdempotencyRecord`: (`actorKind`, `actorId`, `method`, `routeTemplate`, `key`).
- **Cột khác:**
  - `requestHash`: SHA-256 của body chuẩn hóa cùng tham số path;
  - `status`, `responseBody`;
  - `guestDeviceId`: chỉ có với `actorKind = joinCode`;
  - `createdAt`, có chỉ mục để dọn.
- **Luồng xử lý:** ApiLayer mở transaction ngoài cùng `BEGIN IMMEDIATE` (Q1 A) rồi, trong transaction đó:
  1. Tra bản ghi theo khóa chính.
     - Có, cùng `requestHash` → trả `status` và `responseBody` đã lưu, không chạy nghiệp vụ.
     - Có, khác `requestHash` → 422 `IDEMPOTENCY_KEY_REUSED`.
  2. Mở savepoint, gọi khối nghiệp vụ với `tx`. Sự kiện khối đăng ký gắn với savepoint.
  3. Kết quả của khối nghiệp vụ:
     - **thành công:** chèn bản ghi khóa với kết quả, commit, phát sự kiện;
     - **`DomainError` (4xx):** quay về savepoint, bỏ mọi phần ghi dở và sự kiện đã đăng ký. Sau đó chèn bản ghi khóa với lỗi 4xx và commit; transaction lúc này chỉ còn bản ghi khóa;
     - **lỗi khác (5xx):** rollback cả transaction, không lưu bản ghi khóa. Gửi lại cùng khóa thì chạy lại từ đầu.
- **`POST /join/{code}`:** dùng `actorKind = joinCode`, `actorId` là mã băm của mã QR, và lưu `guestDeviceId`.
  - Gửi lại cùng khóa: tạo token mới cho đúng GuestDevice đó, cập nhật `deviceTokenHash`, cấp lại cookie `guest_device` và trả 200 cũ. Bản ghi không lưu token thô.
  - Thứ tự khi gửi lại: tìm thấy bản ghi khóa → kiểm phiên của GuestDevice. Phiên đã đóng thì trả `SESSION_CLOSED`, không cấp cookie, kể cả khi bản ghi lưu 200. Phiên còn mở thì cấp lại cookie và trả 200 đã lưu.
- **Dọn bản ghi:** xóa bản ghi có `createdAt` cũ hơn 24 giờ, khi khởi động tiến trình và mỗi giờ sau đó.
- **Hai yêu cầu cùng khóa:** các transaction chạy lần lượt (xem mục "Tuần tự hóa" bên dưới), nên yêu cầu thứ hai thấy bản ghi của yêu cầu đầu và trả kết quả đó.

## Tuần tự hóa transaction (NFR5.1, NFR8.4)

Thân mọi transaction là **mã đồng bộ**:
- dùng `db.transaction(fn).immediate()` của `bun:sqlite`, vốn là API đồng bộ;
- `fn` không được chứa `await` (Biome không bắt được điều này, nên đặt thành quy ước và kiểm trong review mã).

Vì tiến trình chỉ có một luồng JavaScript, một transaction đồng bộ chạy trọn trước khi handler khác chạy tiếp. Do đó hai yêu cầu của máy chủ không bao giờ chồng nhau trên kết nối duy nhất.

`BEGIN IMMEDIATE` thêm một lớp bảo vệ với kết nối thứ hai từ script (`seed`, `reset-password`, `db:migrate`): script phải chờ khóa ghi hoặc nhận `SQLITE_BUSY`, không chen vào giữa.

Việc đọc lại StaffSession, GuestDevice (`leftAt`) và trạng thái phiên cho thao tác ghi cũng nằm **trong** transaction. Bước xác thực ở đầu chuỗi ApiLayer chỉ là lọc sớm.

## Phát sự kiện sau commit (NFR3.2)

- Khối nghiệp vụ đăng ký sự kiện vào `tx`. Sau commit ngoài cùng, bus gắn `seq` tăng dần theo kênh, rồi phát trong cùng bước đồng bộ (BR7.1).
- `epoch` là chuỗi ngẫu nhiên sinh mỗi lần khởi động tiến trình. `seq` bắt đầu lại từ 0, nên client thấy `epoch` khác thì tải lại toàn bộ.
- Snapshot của kênh đọc dữ liệu và `seq` hiện tại trong cùng một transaction đọc, nên không có khe hở giữa dữ liệu và `seq`.

## Độ bền dữ liệu (NFR14.1, NFR14.2)

- Khi mở cơ sở dữ liệu: `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=FULL`, `PRAGMA foreign_keys=ON`, `PRAGMA busy_timeout=5000`.
- `bun run db:migrate`:
  1. kiểm tiến trình máy chủ đã dừng (cổng không mở); chưa dừng thì báo và thoát;
  2. tạo thư mục `backups/` nếu chưa có;
  3. gọi `VACUUM INTO 'backups/app-<thời điểm UTC đến mili giây>.db'`, được bản sao nhất quán kể cả khi đang có WAL. Tên đích luôn mới, vì `VACUUM INTO` từ chối ghi đè;
  4. chạy migration của Drizzle.
- `.gitignore` có `data/`, `backups/` và `.env`.
- Quay lui: dừng tiến trình, chép bản sao về vị trí file chính, checkout commit trước, khởi động lại (team.md).

## Lỗi ở ranh giới (NFR14.3)

| Ranh giới | Lỗi | Xử lý |
|---|---|---|
| `.env` khi khởi động | Thiếu biến bắt buộc | Dừng ngay, in tên biến; không mở cổng |
| SQLite | `SQLITE_BUSY` sau `busy_timeout` (chỉ xảy ra khi script đang giữ khóa ghi) | Trả 500 `INTERNAL` theo phong bì lỗi, ghi log `error`. Thao tác có khóa idempotency được client gửi lại an toàn |
| SQLite | Lỗi ràng buộc ngoài dự kiến | Rollback, trả 500 `INTERNAL` theo phong bì lỗi, ghi log kèm stack |
| Luồng SSE | Ghi vào luồng đã đóng | Gỡ luồng khỏi `Map`, ghi log `info` |
| Bất kỳ | Lỗi không bắt được | Bộ xử lý lỗi chung của Elysia trả phong bì `INTERNAL`; không lộ stack ra client |

## Health check

`GET /health` (công khai, Q4 A):
- Chạy `SELECT 1` trên cơ sở dữ liệu.
- Trả `200 { status: "ok", db: "ok", uptimeSeconds, sseConnections }`.
- Nếu cơ sở dữ liệu lỗi, trả `503 { status: "degraded", db: "error" }`.

Route này không cần idempotency. Log của route này ở mức `debug`, mặc định không in, để tránh làm ồn log; đây là ngoại lệ có chủ ý của NFR14.5.

## Kiểm chứng (NFR1.1, NFR16.1)

- Test đầu-cuối `e2e/skeleton.test.ts` chạy kịch bản lát cắt 3 lần liên tiếp trên cơ sở dữ liệu mới, và so tổng tiền với tổng tính tay.
- Code Generation của U1 đọc bản ghi spike của Bolt 0 trước khi viết mã. Nếu S1–S4 chưa có kết quả thì dừng.
