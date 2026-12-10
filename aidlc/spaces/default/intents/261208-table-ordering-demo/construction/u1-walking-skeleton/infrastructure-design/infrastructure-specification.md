# Đặc tả hạ tầng — U1 `u1-walking-skeleton`

Nguồn:
- `logical-components.md`, `security-design.md`, `reliability-design.md`, `performance-design.md`, `scalability-design.md` và `observability-design.md` của NFR Design;
- ràng buộc một tiến trình trong `components.md`;
- các route và luồng trong `functional-spec.md` và `contract-summary.md`;
- câu trả lời Q1.1, Q2 và Q3 trong `infrastructure-design-questions.md`.

Bản demo không dùng cloud. "Hạ tầng" ở đây là máy của người làm, một Cloudflare named tunnel và các script vận hành.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Một tiến trình Bun (`apps/server`, Elysia) trên macOS của người làm | Ràng buộc một tiến trình (ADR-011); đủ cho NFR8 |
| Phục vụ giao diện | Một cổng: Elysia phục vụ API, SSE và giao diện TanStack Start đã build (Q2 A) | Cùng origin: cookie `SameSite=Lax` và kiểm `Origin` đơn giản; tunnel trỏ một cổng. Phụ thuộc spike S1 |
| Cổng | `PORT` trong `.env`, mặc định `3000`; máy chủ chỉ nghe `127.0.0.1` | Không mở ra LAN; truy cập từ ngoài chỉ qua tunnel |
| Ingress | Cloudflare **named tunnel** (`cloudflared tunnel run <TUNNEL_NAME>`) → `http://127.0.0.1:${PORT}`, hostname cố định `PUBLIC_BASE_URL`, dùng từ spike S4 (Bolt 0) (Q1.1 A) | Quick tunnel không hỗ trợ SSE và giới hạn 200 yêu cầu đồng thời (tài liệu Cloudflare, trang Quick Tunnels); named tunnel cho HTTPS và URL cố định |
| Trước khi có tunnel | Chỉ thử trên máy tính qua `http://localhost:${PORT}` | Chrome coi `localhost` là ngữ cảnh an toàn nên nhận cookie `Secure` |
| Egress | Không có ở U1 (AI thuộc U8) | — |
| Storage | `data/app.db` (SQLite, WAL, `synchronous=FULL`); `backups/` chứa bản `VACUUM INTO` trước migration, giữ 10 bản mới nhất | NFR14.1, NFR14.2 |
| Environments | Một môi trường: máy của người làm, nhánh `claude` | team.md: không có staging hay production |
| IaC approach | Không có IaC. Cấu hình nằm trong `.env`, `package.json` scripts và `scripts/*.ts`; cấu hình tunnel nằm trong `~/.cloudflared/` | Không có tài nguyên cloud để khai báo |
| Resource sizing | Không đặt giới hạn bộ nhớ hay CPU; `idleTimeout` của `Bun.serve` 60 giây; thân yêu cầu tối đa 64 KB | NFR8.2, NFR6.7 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| SQLite (`bun:sqlite`) | database | Một kết nối trong máy chủ; `journal_mode=WAL`, `synchronous=FULL`, `foreign_keys=ON`, `busy_timeout=5000`; transaction ghi `BEGIN IMMEDIATE` | Script vận hành mở kết nối riêng; `db:migrate` chỉ chạy khi máy chủ đã dừng |
| Bus sự kiện + SSE (Realtime) | queue (trong tiến trình) | `Map<kênh, Set<luồng>>`; sự kiện `ping` mỗi 15 giây; `epoch` mới mỗi lần khởi động | Không có hàng đợi ngoài |
| Cloudflare named tunnel | dns / load-balancer | Tạo một lần: `cloudflared tunnel login`, `cloudflared tunnel create <TUNNEL_NAME>`, `cloudflared tunnel route dns <TUNNEL_NAME> <hostname>`. Chạy: `cloudflared tunnel run <TUNNEL_NAME>`, với ingress trỏ `http://127.0.0.1:${PORT}`. Cú pháp chính xác được chốt ở spike S4 theo tài liệu hiện hành | Chứng chỉ và thông tin xác thực nằm trong `~/.cloudflared/`, ngoài repo. Spike S4 kiểm SSE giữ ≥ 10 phút qua tunnel |
| Bộ giới hạn đăng nhập | cache (trong bộ nhớ) | Tối đa 10.000 mục, dọn mỗi phút | Mất khi khởi động lại |
| Không dùng | cdn, search, cache ngoài | — | Quy mô NFR8 không cần |

## Điều kiện trước spike S4 (Bolt 0)

Người làm chuẩn bị:
- một tài khoản Cloudflare;
- một tên miền đã chuyển DNS sang Cloudflare;
- `cloudflared` đã cài trên máy.

Thiếu một trong ba thì không chạy được S4, và lát cắt chỉ thử được trên máy tính qua `localhost`.

## URL công khai và mã QR

- `PUBLIC_BASE_URL` (ví dụ `https://demo.<tên miền>`) là nguồn duy nhất để dựng link QR `${PUBLIC_BASE_URL}/join/{code}`.
- Khi chạy, máy chủ thêm `PUBLIC_BASE_URL` vào `ALLOWED_ORIGINS`.
- Named tunnel giữ URL cố định, nên khởi động lại máy chủ hay tunnel không làm hỏng mã QR còn hạn, cũng không làm hỏng cookie `guest_device` của khách.
- Khi chỉ chạy `localhost` (chưa có tunnel), `PUBLIC_BASE_URL` để trống và link QR dùng `http://localhost:${PORT}`. Cách này chỉ mở được trên chính máy đó.

## Biến môi trường

Cột "Loại" quyết định việc quét bí mật: biến `secret` được `scan-secrets.ts` tìm trong build và file thay đổi; biến `public` nằm trong `scripts/public-env.txt` và được bỏ qua.

| Biến | Loại | Bắt buộc | Ví dụ trong `.env.example` | Dùng cho |
|---|---|---|---|---|
| `PORT` | public | Không | `3000` | Cổng máy chủ |
| `DATABASE_PATH` | public | Không | `data/app.db` | File SQLite |
| `PUBLIC_BASE_URL` | public | Có khi có tunnel | (để trống) | Link QR, thêm vào `ALLOWED_ORIGINS` |
| `ALLOWED_ORIGINS` | public | Có | `http://localhost:3000` | Kiểm `Origin` (NFR6.8) |
| `TUNNEL_NAME` | public | Có khi có tunnel | (để trống) | Tên named tunnel |
| `LOG_LEVEL` | public | Không | `info` | Mức log tối thiểu |
| `SEED_STAFF_PASSWORD` | secret | Có khi chạy seed | (để trống) | Mật khẩu tài khoản mẫu (BR2.2) |

`scripts/public-env.txt` chứa đúng các biến `public` ở bảng trên. Mọi biến mới mặc định là `secret` cho tới khi được thêm vào danh sách này. Các khóa AI (DeepSeek, Google AI Studio) không cần ở U1; U8 thêm chúng với loại `secret`.

## Cấu trúc thư mục liên quan hạ tầng

| Đường dẫn | Có trong git | Nội dung |
|---|---|---|
| `.env` | Không | Giá trị thật |
| `.env.example` | Có | Tên biến, không có giá trị bí mật |
| `data/` | Không | `app.db` và các file WAL |
| `backups/` | Không | Bản sao trước migration, giữ 10 bản mới nhất |
| `logs/` | Không | Log của `bun run demo`, giữ 10 file mới nhất |
| `scripts/` | Có | `demo.ts`, `db-migrate.ts`, `seed.ts`, `reset-password.ts`, `scan-secrets.ts`, `public-env.txt`, `latency-report.ts`, `load-demo.ts` |
