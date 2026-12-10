# Đặc tả hạ tầng — U2 `u2-staff-shop-floor`

Nguồn:
- `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` và `logical-components.md` của NFR Design U2;
- danh mục khối trong `components.md`;
- `functional-spec.md` của U2 và `contract-summary.md` (route mới của U2);
- đặc tả hạ tầng của U1 (`construction/u1-walking-skeleton/infrastructure-design/`), nền cho toàn bộ bản demo.

U2 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài hay môi trường. Mọi lựa chọn của U1 (một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, một môi trường) giữ nguyên. Phần dưới chỉ ghi những gì U2 thay đổi.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không đổi: một tiến trình Bun (`apps/server`) | U2 chỉ thêm route và khối nghiệp vụ trong tiến trình |
| Ingress | Không đổi: Cloudflare named tunnel → `127.0.0.1:${PORT}`. `GET /uploads/{file}` và `PUT /admin/shop/logo` đi qua cùng tunnel. `GET /uploads` nằm ngoài chuỗi xác thực của ApiLayer nhưng đi qua `handle` của `app.ts` như mọi yêu cầu, nên vẫn có dòng nhật ký `request` với `route` và `durationMs` | Thân yêu cầu tối đa 4 MB (`HARD_BODY_CAP`) nằm xa dưới giới hạn thân của Cloudflare, nên tunnel không cần cấu hình thêm |
| Storage | Thêm thư mục `data/uploads/` cho file logo (`logo-<hex>.<ext>`). `data/app.db` và `backups/` như U1 | NFR6.14, NFR8.6; tên file ngẫu nhiên nên không lộ qua đường dẫn |
| Sao lưu | `VACUUM INTO` của U1 không kèm `data/uploads/`; hướng dẫn vận hành: sao chép thư mục này khi sao lưu hay chuyển máy. Mất thư mục thì logo hiện chữ cái đầu của tên quán (BR12.5) | NFR14.6; không thêm cơ chế sao lưu riêng cho một file nhỏ |
| Migration | Một migration Drizzle mới (cột `logo_mime`, `logo_version`, `name_key`, chỉ mục duy nhất mới). Thứ tự trong `migrateWithBackup`: (1) kiểm trùng tên bàn, có trùng thì dừng, chưa sao lưu hay sửa gì; (2) sao lưu `VACUUM INTO`; (3) áp dụng migration. `ensureTableKeys` là hàm riêng, gọi từ **cả** `scripts/demo.ts` (sau `migrateWithBackup`, kể cả khi không có migration chờ), `db:migrate` và `startServer`, nên không phụ thuộc đường nào chạy trước | NFR14.7; chi tiết ở `reliability-design.md` mục 5 |
| Environments | Không đổi: một môi trường | team.md |
| IaC approach | Không có | Không có tài nguyên cloud |
| Resource sizing | Giới hạn thân đổi từ "64 KB mọi route" thành: `Bun.serve` `maxRequestBodySize` = 4 MB; route thường 64 KB; route logo 2 MB + 64 KB | NFR6.16 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| SQLite | database | Không đổi; thêm cột và chỉ mục như migration trên | `ensureTableKeys` chạy khi máy chủ khởi động, trước khi nhận yêu cầu |
| Thư mục `data/uploads/` | storage (file) | Tạo khi khởi động nếu thiếu; chỉ máy chủ ghi; một file logo đang dùng cộng file tạm trong lúc thay thế | `purgeOrphanLogos` dọn file `logo-*` không được tham chiếu **chỉ khi** thư mục uploads đã ghép đôi rõ ràng với cơ sở dữ liệu đang mở (xem dưới) |

**Ghép đôi uploads với cơ sở dữ liệu.** `UPLOADS_DIR` mặc định là `data/uploads` nên có thể trỏ nhầm vào dữ liệu thật khi cơ sở dữ liệu là bản tạm hay bản khôi phục. Quy tắc: `purgeOrphanLogos` chỉ chạy khi `UPLOADS_DIR` được cấu hình rõ ràng cùng nhóm với `DATABASE_PATH` (mặc định cả hai nằm dưới `data/`), hoặc khi người gọi truyền thư mục uploads đã dùng cho chính cơ sở dữ liệu đó. `startServer` nhận `uploadsDir` như một phần của `config` cùng với `database`. Mọi test và e2e tạo cơ sở dữ liệu tạm **cũng tạo thư mục uploads tạm** và truyền cả hai; có test khẳng định `bun run verify` không đụng `data/uploads/`. Khi khôi phục một bản sao SQLite cũ, người vận hành cũng khôi phục `data/uploads/` tương ứng, nếu không logo lúc đó bị dọn hoặc hiện chữ cái đầu.
| Bus sự kiện + SSE | queue (trong tiến trình) | Không đổi; thêm sự kiện `AccountAccessChanged` và kiểm vai trò ở mỗi nhịp 15 giây | Không có sự kiện realtime mới cho khách |
| Cloudflare named tunnel | dns / load-balancer | Không đổi | `/uploads` dùng `Cache-Control: immutable`, nên điện thoại chỉ tải logo một lần cho mỗi bản |
| Không dùng | cdn, search, cache ngoài, bộ lưu trữ đối tượng | — | Một file logo không cần dịch vụ riêng |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| `data/uploads/` | U2 (logo) | U3 (ảnh món, sẽ thêm tiền tố riêng) | Tiền tố tên file trong bảng `UPLOAD_PREFIXES`; mỗi khối chỉ dọn file có tiền tố của mình |
| Bảng `BODY_LIMITS` | U2 | U3 (tải ảnh món) | Thêm route lớn là thêm một dòng ở `@app/contracts`; mặc định 64 KB |

## Biến môi trường

Biến mới của U2, cùng quy tắc quét bí mật như U1 (`scripts/public-env.txt`):

| Biến | Loại | Bắt buộc | Ví dụ trong `.env.example` | Dùng cho |
|---|---|---|---|---|
| `UPLOADS_DIR` | public | Không | `data/uploads` | Thư mục file logo; mặc định `data/uploads` |

Các biến của U1 giữ nguyên. Thêm `UPLOADS_DIR` vào `scripts/public-env.txt`, `.env.example` và danh sách `CONFIG_VARS` trong `config.ts`; `.gitignore` đã bỏ qua cả `data/` nên `data/uploads/` không vào git.

## Cấu trúc thư mục liên quan hạ tầng

| Đường dẫn | Có trong git | Nội dung |
|---|---|---|
| `data/uploads/` | Không | File logo (thuộc `data/`, đã bị git bỏ qua) |
| `scripts/db-migrate.ts` | Có | Thêm bước kiểm trùng `nameKey` trước migration và gọi `ensureTableKeys` |
