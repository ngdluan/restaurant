# Đặc tả hạ tầng — U8 `u8-ai-assistant`

Nguồn: tài liệu NFR Design và NFR Requirements của U8; `functional-spec.md` và `entities.md` của U8; `spikes/RESULTS.md`; đặc tả hạ tầng của U1–U7 (nền cho toàn bản demo); `.env.example`, `scripts/public-env.txt`.

U8 không thêm tiến trình, môi trường, bảng hay bộ nhớ chia sẻ. Hai điểm mới: **lưu lượng ra ngoài** tới hai dịch vụ AI và **hai khóa API bí mật**. Một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường: giữ nguyên.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không đổi: một tiến trình Bun (`apps/server`) | U8 thêm khối lõi, hai route và adapter trong tiến trình hiện có |
| Lưu lượng ra | HTTPS từ máy chạy demo tới `api.deepseek.com` và `generativelanguage.googleapis.com` (cổng 443). Không cần mở cổng vào, không cần thay đổi tường lửa chặn chiều ra thông thường | NFR6.44; chỉ hai host cố định |
| Ingress | Không đổi: Cloudflare named tunnel. Hai route POST đi qua cùng tunnel; thời gian chờ một yêu cầu tới 35 giây. Giới hạn thời gian đọc phản hồi của Cloudflare (mặc định 100 giây, chưa xác nhận cho gói của người làm) lớn hơn 35 giây | Không cần dòng ingress mới; Bun `idleTimeout` 60 giây > 35 giây |
| Realtime | Không thêm kênh hay sự kiện SSE | Giữ tải SSE như NFR8.1 |
| Storage | Không đổi: không bảng, cột, tệp mới; câu hỏi và trả lời không được lưu | NFR14.34, NFR7.10 |
| Bộ nhớ trong tiến trình | Hạn mức trượt (< 20 KB), khóa đang chờ, canary; mất khi khởi động lại | NFR8.22 |
| Cấu hình công khai | `ASSISTANT_ENABLED` (mặc định `true`), `DEEPSEEK_MODEL` (mặc định `deepseek-chat`), `GOOGLE_MODEL` (mặc định `gemini-2.5-flash`) thêm vào `scripts/public-env.txt`, `CONFIG_VARS` và `.env.example` | NFR12.10 |
| Bí mật | `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY` chỉ trong `.env` (git-ignored) của máy chạy demo; `.env.example` giữ tên với giá trị trống; không có trong `scripts/public-env.txt` nên `scan-secrets` coi là bí mật | `project.md` (Forbidden, Mandated); NFR6.43, NFR7.9 |
| Xoay khóa | Đổi giá trị trong `.env` rồi khởi động lại; không có bí mật nào trong bản sao lưu SQLite | Không có kho bí mật (đúng quy mô demo) |
| Migration và sao lưu | Không có migration; `bun run db:migrate` vẫn sao lưu `VACUUM INTO` trước và chạy lại không đổi | NFR14.34, NFR14.2 |
| Khôi phục | Như `team.md`: checkout commit trước; hoặc `ASSISTANT_ENABLED=false` rồi khởi động lại để tắt U8 ngay, không đổi mã | Quay lui đơn giản, không dữ liệu U8 để dọn |
| Dịch vụ ngoài | DeepSeek (chính), Google AI Studio (dự phòng): dịch vụ bên thứ ba tính phí theo lượng dùng, cần tài khoản và khóa của người làm | FR13.2, C15 |
| Dependency | Thêm `@google/adk` 2.5.0 vào `apps/server` (một thư viện); `bun.lock` đổi một lần | `tech-stack-decisions.md` |
| Thiết bị | Điện thoại khách qua HTTPS của tunnel (C5; mic cần ngữ cảnh an toàn HTTPS); máy tính của quản lý (M5) | NFR11.7, NFR7.12 |
| Dữ liệu mẫu | `demo` và `load-demo` thêm món mô tả dài, món có tên giống chỉ dẫn, món Sold out và Hidden; dữ liệu tổng hợp | NFR8.23 |

## Điều kiện tiên quyết trước khi viết adapter (NFR16.2)

1. Người làm tạo khóa DeepSeek và Google AI Studio, đặt vào `.env` (không dán vào hội thoại hay commit).
2. Chạy hai spike với khóa thật (lệnh ở `spikes/RESULTS.md`): `bun --env-file=../../.env run agent.ts` (S2), `fallback.ts` và `fallback.ts --simulate-deepseek-error` (S3).
3. Ghi đạt hoặc không đạt và phương án dự phòng đã chọn vào `spikes/RESULTS.md`. Không đạt thì dùng adapter HTTP trực tiếp (xem `tech-stack-decisions.md`).
4. Đặt hạn mức tiêu dùng (budget cap) trong bảng điều khiển của từng nhà cung cấp nếu có.

## Dung lượng và chi phí

Trần thiết kế: 40 phiên × 20 câu mỗi 10 phút = 800 câu mỗi 10 phút, mỗi câu tối đa ≈ 30,000 token đầu vào (ước lượng, chưa đo). Thực tế demo (vài chục câu) nhỏ hơn nhiều. Chi phí do nhà cung cấp tính, ngoài hệ thống; xem `monitoring-design.md`.

## Rủi ro hạ tầng đã nhận diện

| Rủi ro | Biện pháp |
|---|---|
| Khóa lọt vào commit | `.env` git-ignored; `scan-secrets` trong `verify`; Forbidden trong `project.md` |
| Nhà cung cấp ngừng hoạt động đúng lúc demo | Dự phòng Google; nếu cả hai lỗi: thông báo chuẩn, đặt món vẫn chạy; `ASSISTANT_ENABLED=false` để ẩn lỗi nếu cần |
| Mạng của buổi demo chặn chiều ra | Trợ lý báo không khả dụng, phần còn lại chạy; kiểm trước buổi demo bằng bộ câu tấn công thật |
| Hết hạn mức API | Đặt budget cap; 429 theo phiên chỉ bảo vệ chi phí, không phải hạn mức nhà cung cấp |
