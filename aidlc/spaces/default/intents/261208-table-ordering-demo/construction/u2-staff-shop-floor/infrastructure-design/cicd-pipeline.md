# Quy trình build và phát hành — U2 `u2-staff-shop-floor`

Nguồn: quy tắc Deployment và Testing Posture trong team.md; `reliability-design.md` (migration, `ensureTableKeys`), `security-design.md` (giới hạn thân, tải logo), `observability-design.md`, `logical-components.md` của NFR Design U2; quy trình của U1 (`cicd-pipeline.md`).

Không có CI và không deploy tự động. Quy trình của U1 giữ nguyên: cổng `bun run verify` (Biome, `tsc --noEmit`, `bun test`, build, quét bí mật) trước mỗi commit vào `claude`, và phát hành bằng `bun run demo`. Phần dưới chỉ ghi điểm U2 thêm.

## Thay đổi lên cổng trước commit

| Bước | Thay đổi của U2 | Gate |
|---|---|---|
| Test | Thêm test cho StaffAccess quản trị, ShopProfile, FloorPlan, `sniffImage`, `readLimited`, giới hạn thân theo route, `GET /uploads`, kiểm tra bảng `x-roles` cho route mới, thu hồi SSE và migration `nameKey` (cơ sở dữ liệu tạm) | Mọi test xanh, gồm cả e2e lát cắt của U1 chạy lại sau các thay đổi lên code U1 |
| Build | Giao diện thêm A1, M7, M8; không đổi lệnh build | Thành công |
| Quét bí mật | `UPLOADS_DIR` thêm vào `scripts/public-env.txt` | Như U1 |

## Phát hành lên máy demo

Các bước như U1. Điểm khác khi thay đổi này lên máy đã có dữ liệu:

1. Dừng máy chủ.
2. `bun run demo` chạy `migrateWithBackup` khi có migration chờ. Thứ tự (khớp `reliability-design.md` mục 5): **kiểm trùng tên bàn trước** (cùng tên sau khi bỏ khoảng trắng đầu cuối và hạ chữ thường); nếu có trùng thì dừng và in các tên trùng, chưa sao lưu hay sửa gì, người vận hành đổi tên rồi chạy lại; nếu không trùng thì sao lưu `VACUUM INTO`, rồi áp dụng migration.
3. `scripts/demo.ts` luôn gọi `ensureTableKeys` sau bước 2, kể cả khi không có migration chờ (`migrateWithBackup` thoát sớm). Nếu thất bại, `demo` dừng và máy chủ không khởi động cho tới khi tên bàn trùng được sửa; `startServer` cũng tự gọi nó như chốt chặn cuối.
4. Máy chủ tạo `data/uploads/` nếu thiếu và dọn file logo mồ côi.

## Kiểm tra tay trước khi đóng Unit

| Kiểm tra | Cách làm | Đạt khi |
|---|---|---|
| Quản trị trên điện thoại (NFR9.2, NFR11.2) | Mở A1, M7, M8 qua `PUBLIC_BASE_URL` trên một iPhone và một Android; chọn logo bằng ô chọn file gốc | Không cuộn ngang, nút ≥ 44 px, logo hiện đúng ở mọi màn |
| Thu hồi quyền (NFR5.2, NFR6.13) | Một Phục vụ đăng nhập trên điện thoại; Quản lý khóa tài khoản đó | Điện thoại bị đăng xuất, kênh SSE đóng trong ≤ 15 giây |
| Tải logo sai (AC1.2.3) | Chọn file 3 MB, rồi file `.exe` đổi đuôi `.png` | Cả hai bị từ chối với thông báo dưới ô Upload |
| Không hồi quy U1 (NFR2.9) | `latency-report` trên ca demo | Đạt NFR2.1 và NFR2.2 như trước |

## Quay lui

Như U1: dừng máy chủ, `git revert` commit lỗi trên `claude`. **Quay lui qua migration của U2 thì bắt buộc khôi phục cơ sở dữ liệu**: chép bản sao `backups/app-<thời điểm>-before-<migration>.db` về `data/app.db` và xóa `data/app.db-wal`, `data/app.db-shm`. Nếu chỉ `git revert` mà giữ cơ sở dữ liệu mới, mã U1 chạy trên lược đồ U2 (`name_key NOT NULL DEFAULT ''` cùng chỉ mục duy nhất) và bàn thứ hai do mã U1 tạo sẽ trùng khóa rỗng. Khôi phục bản sao làm mất dữ liệu tạo sau lúc sao lưu (chấp nhận được với dữ liệu thử). Thư mục `data/uploads/` không bị đụng khi quay lui; file logo không còn được tham chiếu sẽ bị `purgeOrphanLogos` dọn ở lần khởi động sau của mã U2.

## Bí mật trong quy trình

Không thêm bí mật mới. `UPLOADS_DIR` là biến `public`. U2 không dùng khóa AI.
