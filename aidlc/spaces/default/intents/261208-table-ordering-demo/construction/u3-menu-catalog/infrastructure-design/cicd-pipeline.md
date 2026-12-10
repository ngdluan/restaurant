# Quy trình build và phát hành — U3 `u3-menu-catalog`

Nguồn: quy tắc Deployment và Testing Posture trong team.md; `reliability-design.md` (migration `0002`, `ensureNameKeys`, ảnh ba pha), `security-design.md` (giới hạn thân, tải ảnh, `scan-secrets`), `observability-design.md`, `logical-components.md` của NFR Design U3; quy trình của U1 và U2 (`cicd-pipeline.md`); mã `package.json`, `scripts/db-migrate.ts`, `scripts/demo.ts`.

Không có CI và không deploy tự động. Quy trình của U1 và U2 giữ nguyên: cổng `bun run verify` trước mỗi commit vào `claude` và phát hành bằng `bun run demo`. Phần dưới chỉ ghi điểm U3 thêm. Lệnh `verify` trong `package.json` không đổi:

```
bun run lint && bun run typecheck && bun run test && bun run build && bun scripts/scan-secrets.ts
```

## Thay đổi lên cổng trước commit

| Bước | Thay đổi của U3 | Gate |
|---|---|---|
| Lint (`biome check .`) | Không đổi lệnh; áp dụng cho mã U3 | Không có lỗi |
| Type-check (`turbo run typecheck`) | Không đổi lệnh; union `MenuAction`, `ensureNameKeys` trả cấu trúc theo thực thể, `TOO_LARGE_AS_FIELD`, `UPLOAD_EXTENSIONS` do `tsc` bảo vệ | Không có lỗi |
| Test (`bun run test`) | Thêm test (thuộc thư mục đã có trong lệnh `test`, không cần sửa script): `discountPct` (bảng giá trị, NFR13.3); MenuCatalog (tạo, sửa, xóa hay lưu trữ món, nhóm, nguyên liệu; `NAME_TAKEN`; BR15.5 Waiter gửi `hidden` bị 403; BR15.6; BR16.3; BR17.2); `uploads/` (`sniffImage` bỏ SVG, `newUploadName`, `purgeOrphans` theo tiền tố, ảnh ba pha với giả lỗi ghi file và lỗi giao dịch); giới hạn thân (5 MB + 1 byte và 5 MB + 64 KB + 1 byte cho 400 ở ô ảnh; 6 MB + 1 byte cho 413; 65 KB vào route thường); `GET /uploads` (`dish-<hex>.svg` và `..` đều 404; header `nosniff` và `immutable`); bảng `x-roles` cho `PUT/DELETE /admin/dishes/{dishId}/image`; SSE `dish.availability_changed` ≤ 2 giây và nối lại; Idempotency cho ba route POST; migration `0002` (dữ liệu trùng hoa thường, trùng chỉ khi NFC, chạy hai lần liên tiếp, bắt dòng `name_keys.*`); dọn mồ côi bắt dòng `uploads.purged` có `prefix`; sink ném lỗi vẫn trả phản hồi thật và có `realtime.publish failed`; `GET /menu` với 200 món, 30 nguyên liệu (NFR2.10); món có `imagePath` mà file mất vẫn 200; render M4, M5, M6, thẻ C1 (`<script>` hiện nguyên chữ, `loading="lazy"`, nút `aria-disabled`); e2e lát cắt U1 và U2 chạy lại | Mọi test xanh |
| Kiểm tĩnh `dangerouslySetInnerHTML` (NFR6.21) | Một test quét mã nguồn `apps/web` không có `dangerouslySetInnerHTML`; nằm trong `bun test`, nên không thêm bước vào `verify` | Test xanh |
| Build | Giao diện thêm M4, M5, M6 và thẻ món C1 mới; không đổi lệnh build | Thành công |
| Quét bí mật (`scan-secrets`) | Không đổi: U3 không thêm biến môi trường hay bí mật (`scripts/public-env.txt` giữ nguyên) | Như U1 |

Lệnh `verify` không đụng `data/` hay `data/uploads/` thật: mọi test và e2e của U3 tạo cơ sở dữ liệu và thư mục uploads tạm và truyền cặp ghép đôi (`uploadsPaired`). Không đặt mức phủ tối thiểu (team.md).

## Phát hành lên máy demo

Các bước như U1 và U2 (`git pull`, `bun install`, dừng máy chủ, `bun run demo`). Điểm khác khi đưa U3 lên máy đã có dữ liệu:

1. Dừng máy chủ (`db:migrate` và `demo` từ chối chạy khi máy chủ còn trả lời trên `PORT`).
2. **Trước khi chạy, nên sao lưu cặp** cơ sở dữ liệu và uploads thủ công nếu có ảnh logo quan trọng (`rsync -a data/uploads/ backups/uploads-$(date -u +%Y%m%d)/`); `0002` không đụng thư mục uploads nên đây chỉ là thận trọng, không bắt buộc.
3. `bun run demo` chạy `migrateAndEnsureKeys`. Thứ tự: **kiểm trùng tên trước** (nhóm, món, nguyên liệu chưa lưu trữ theo `lower(trim(name))`; có trùng thì in dòng JSON `name_keys.conflict` kèm các tên trùng, dừng, chưa sao lưu hay sửa gì; người vận hành đổi tên rồi chạy lại); nếu không trùng thì sao lưu `VACUUM INTO` thành `backups/app-<thời điểm>-before-<migration chờ đầu tiên>.db` (thường là `before-0002_u3_menu_catalog`; máy còn thiếu `0001` có `before-0001_...`, nên chọn bản mới nhất bằng `ls -t backups/`), rồi áp dụng `0002`.
4. `ensureNameKeys` luôn chạy sau bước 3, kể cả khi không có migration chờ. Nếu hai bản ghi chỉ trùng khi tính khóa đầy đủ (NFC, dấu), thất bại và `demo` dừng, máy chủ không khởi động; `startServer` cũng tự gọi nó như chốt chặn cuối. Có dòng đổi thì in `name_keys.updated`.
5. Máy chủ vào `startServer`: nếu thư mục uploads ghép đôi với cơ sở dữ liệu thì dọn file mồ côi theo `logo-` và `dish-`, ghi `uploads.purged` kèm `prefix` khi có file bị xóa.
6. Seed: dữ liệu mẫu trong `packages/core/src/demo-setup/seed.ts` được đổi để ghi `nameKey`; đây là việc của Code Generation, kiểm bằng test migration và seed.

Không có blue-green hay canary: một máy, một người vận hành.

## Kiểm tra tay trước khi đóng Unit

| Kiểm tra | Cách làm | Đạt khi |
|---|---|---|
| Quản trị menu trên điện thoại (NFR9.3, NFR10.3, NFR11.3) | Mở M4, M5, M6 qua `PUBLIC_BASE_URL` trên iPhone (Safari, iOS 17+), Android (Chrome, 13+) và Chrome máy tính; chọn ảnh bằng ô chọn file gốc | Không cuộn ngang, nút ≥ 44 px, nhãn Sold out và giảm giá có chữ, thẻ C1 một tay dùng được |
| Tải ảnh 5 MB qua tunnel (giả định Cloudflare, NFR2.12) | Tải ảnh 5 MB cho một món qua `PUBLIC_BASE_URL` từ điện thoại, rồi ảnh 5 MB + 1 byte và ảnh 6 MB + 1 byte | Ảnh 5 MB lên được và hiện ở C1; ảnh quá 5 MB bị chặn với thông báo dưới ô ảnh, không có `413` trơn ở ca 5 MB; ghi `cf-cache-status` quan sát được |
| Tải ảnh trên mạng yếu | Cùng bước, trên 4G yếu hoặc giả lập chậm | Không hết hạn giữa chừng (giả định `IDLE_TIMEOUT_SECONDS` = 60); nếu hỏng ghi vào memory và dùng ảnh nhỏ hơn |
| Lưu đệm ảnh | `curl -sI https://<PUBLIC_BASE_URL>/uploads/dish-<hex>.jpg` hai lần | Có `Cache-Control: public, max-age=31536000, immutable` và `X-Content-Type-Options: nosniff`; ghi lại `cf-cache-status` |
| Cờ realtime (NFR3.3) | Hai điện thoại mở C1; Quản lý đổi Sold out | Cả hai thẻ đổi trong ≤ 2 giây |
| Menu 200 món (NFR8.7, NFR2.14) | nạp dữ liệu phóng to bằng `bun scripts/seed-large-menu.ts` (script mới của U3: tạo 15 nhóm, 60 nguyên liệu, 200 món mỗi món tối đa 30 nguyên liệu, tên khác nhau theo `nameKey`, NFR8.8; `load-demo.ts` không làm việc này, nó mở 60 luồng SSE và chạy kịch bản đặt món, và gọi bằng `bun scripts/load-demo.ts` vì `package.json` không có script `load-demo`), rồi `bun run demo` và mở C1 trên điện thoại | M4 và C1 không treo; số yêu cầu ảnh khi mở trang chỉ gồm ảnh trong khung nhìn và vùng đệm |
| Không hồi quy (NFR2.15) | `bun scripts/latency-report.ts logs/demo-<thời điểm>.log` sau kịch bản | Đạt NFR2.1, NFR2.2 và NFR2.10 |
| Dung lượng uploads | `du -sh data/uploads`, `df -h .` | Đĩa còn đủ chỗ cho 1 GB |

## Quay lui

Như U1 và U2: dừng máy chủ, `git revert` commit lỗi trên `claude`. **Quay lui qua migration `0002` thì bắt buộc khôi phục cơ sở dữ liệu**: chép `backups/app-<thời điểm>-before-<migration chờ đầu tiên>.db` (thường là `before-0002_u3_menu_catalog`; máy còn thiếu `0001` có `before-0001_...`, nên chọn bản mới nhất bằng `ls -t backups/`) về `data/app.db` và xóa `data/app.db-wal`, `data/app.db-shm`. Lý do: nếu chỉ `git revert` mà giữ cơ sở dữ liệu đã lên `0002`, mã U2 chạy trên lược đồ có `name_key NOT NULL DEFAULT ''` cùng chỉ mục duy nhất một phần; món, nhóm hay nguyên liệu thứ hai mà mã U2 tạo ra sẽ có `name_key` rỗng và trùng khóa, nên ghi lỗi.

- Chỉ giữ 10 bản trong `backups/` (`pruneBackups`), nên quay lui được tối đa 10 migration gần nhất; với demo là đủ. Khôi phục làm mất dữ liệu tạo sau lúc sao lưu, chấp nhận được với dữ liệu thử.
- **Uploads khi quay lui:** `data/uploads/` không bị đụng. Mã U2 chỉ phục vụ và chỉ dọn tiền tố `logo-`, nên các file `dish-*` còn nằm lại, không bị xóa, không hiển thị (bản khôi phục không tham chiếu chúng) và vẫn chiếm đĩa; chạy lại mã U3 trên bản cơ sở dữ liệu đó sẽ dọn chúng như mồ côi (`uploads.purged`, `prefix: "dish-"`). Muốn giữ ảnh, chép chúng ra trước khi chạy lại mã U3.
- Nếu `0002` lỗi giữa chừng khi áp dụng (chưa xác minh Drizzle có bọc cả file trong một giao dịch hay không), bản `VACUUM INTO` vừa tạo là điểm khôi phục; làm các bước trên.
- Nếu `name_keys.conflict` chặn khởi động: đây không phải lỗi cần quay lui; đổi tên bản ghi trùng (tên có trong dòng nhật ký) rồi chạy lại. Chưa có gì bị sửa ở thời điểm dừng.

## Bí mật trong quy trình

Không thêm bí mật mới. U3 không thêm biến môi trường (`UPLOADS_DIR` của U2 được dùng chung); không dùng khóa AI; ảnh trong `data/uploads/` thuộc `data/` đã bị git bỏ qua và không bao giờ được commit (NFR7.5).
