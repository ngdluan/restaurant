# Quy trình build và phát hành — U1 `u1-walking-skeleton`

Nguồn: quy tắc Deployment và Testing Posture trong team.md; `observability-design.md` (chuỗi `bun run verify`), `security-design.md` (quét bí mật), `reliability-design.md` (migration và sao lưu) của NFR Design; `logical-components.md`; `contract-summary.md` và `functional-spec.md` cho bộ test.

Không có máy chủ CI và không deploy tự động (team.md). "Pipeline" là chuỗi lệnh local, chạy trên máy người làm.

## Cổng trước commit

`bun run verify` chạy lần lượt các bước sau và dừng ở bước đầu tiên đỏ:

| Bước | Lệnh | Gate |
|---|---|---|
| 1. Format và lint | `biome check .` | Không có lỗi |
| 2. Type-check | `turbo run typecheck` (`tsc --noEmit` mọi gói) | Không có lỗi |
| 3. Test | `bun test` (unit, integration, e2e lát cắt trên cơ sở dữ liệu tạm) | Mọi test xanh |
| 4. Build | `turbo run build` (giao diện web) | Build thành công |
| 5. Quét bí mật | `bun scripts/scan-secrets.ts` | Không có giá trị bí mật trong build hay file thay đổi; `.env` bị git bỏ qua |

Commit vào `claude` chỉ khi `verify` xanh. Không đặt mức phủ tối thiểu (team.md).

## Phát hành lên máy demo

Máy demo cũng là máy dev, nên phát hành là các bước tay sau:

1. `git pull` commit mới nhất của `claude` (khi làm trên máy khác).
2. `bun install`.
3. Dừng máy chủ đang chạy (Ctrl+C).
4. `bun run demo`. Lệnh này lần lượt:
   - kiểm biến bắt buộc trong `.env`;
   - chạy `db:migrate`, nhưng **chỉ khi có migration chưa áp dụng**: sao lưu bằng `VACUUM INTO` rồi migrate, sau đó xóa bớt để `backups/` còn 10 bản mới nhất. Không có migration mới thì không sao lưu, nên khởi động lại nhiều lần không đẩy bản sao trước migration ra khỏi danh sách;
   - build giao diện nếu chưa build;
   - nếu `TUNNEL_NAME` có giá trị thì khởi động `cloudflared tunnel run <TUNNEL_NAME>`, chờ tunnel kết nối (tối đa 30 giây);
   - khởi động máy chủ với `ALLOWED_ORIGINS` = giá trị trong `.env` cộng `PUBLIC_BASE_URL`, rồi in URL;
   - gọi `/health` và in kết quả;
   - ghi stdout vào `logs/demo-<thời điểm>.log`, giữ 10 file mới nhất.
5. Lần đầu trên một bản clone mới: `cp .env.example .env`, điền giá trị, rồi chạy `bun run seed` trước bước 4.

Không có blue-green hay canary: một máy, một người dùng vận hành.

## Kiểm tra tay trước khi xác nhận lát cắt (Bolt 4)

| Kiểm tra | Cách làm | Đạt khi |
|---|---|---|
| Kịch bản trên điện thoại (NFR11.1, NFR1.1) | Chạy kịch bản lát cắt qua `PUBLIC_BASE_URL` trên một iPhone (Safari, iOS 17+) và một Android (Chrome, 13+), kèm máy tính cho K1 và M3 | Ba lượt liên tiếp không lỗi, tổng tiền khớp tính tay |
| Tải demo (NFR8.1, NFR8.2) | `bun scripts/load-demo.ts --minutes 10 --base-url <PUBLIC_BASE_URL>`: nạp dữ liệu phóng to, mở 60 luồng SSE qua tunnel (mặc định `localhost` nếu không có `--base-url`), chạy kịch bản song song, rồi in số luồng bị rớt và p95 từ log | 0 luồng rớt; p95 trong NFR2.2 |
| Độ trễ (NFR2.1–NFR2.4) | `bun scripts/latency-report.ts logs/demo-<thời điểm>.log` | Đạt các ngưỡng ở `monitoring-design.md` |

## Quay lui

1. Dừng máy chủ (Ctrl+C).
2. Trên nhánh `claude`, `git revert <commit lỗi>` rồi commit, để nhánh vẫn đi tiếp và HEAD không bị tách khỏi `claude`.
3. Nếu commit lỗi có migration: chép bản sao tạo ngay trước migration đó (tên có thời điểm, trong `backups/`) về `data/app.db`, và xóa `data/app.db-wal` và `data/app.db-shm` nếu có.
4. `bun install`, rồi `bun run demo`.

Tên bản sao gồm thời điểm và tên migration sắp chạy (`app-<thời điểm>-before-<migration>.db`), nên tìm được đúng bản. Chỉ giữ 10 bản, nên quay lui được tối đa 10 migration gần nhất; với bản demo như vậy là đủ.

Bước 3 làm mất dữ liệu tạo sau lúc sao lưu. Bản demo chỉ có dữ liệu thử nên chấp nhận được (project.md).

## Bí mật trong quy trình

- Không có CI nên không có kho bí mật của CI. Bí mật chỉ nằm trong `.env` trên máy người làm.
- Thông tin xác thực của named tunnel nằm trong `~/.cloudflared/`, ngoài repo.
- `scan-secrets.ts` chặn commit nếu giá trị của một biến `secret` xuất hiện trong file thay đổi hoặc trong build. Biến `public` liệt kê trong `scripts/public-env.txt` được bỏ qua, nên `DATABASE_PATH` hay `PUBLIC_BASE_URL` xuất hiện trong tài liệu không làm lệnh đỏ (xem bảng biến ở `infrastructure-specification.md`).
