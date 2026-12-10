# Đặc tả hạ tầng — U3 `u3-menu-catalog`

Nguồn:
- `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` và `logical-components.md` của NFR Design U3, cùng `nfr-requirements/` của U3;
- `functional-spec.md`, `entities.md` (mục "Migration của U3") của U3 và `contract-summary.md` (route mới của U3);
- đặc tả hạ tầng của U1 và U2 (`construction/u1-walking-skeleton/infrastructure-design/`, `construction/u2-staff-shop-floor/infrastructure-design/`), nền cho toàn bộ bản demo;
- mã đã đọc: `scripts/db-migrate.ts`, `scripts/demo.ts`, `scripts/public-env.txt`, `.env.example`, `.gitignore`, `package.json`, `apps/server/src/{server,config}.ts`, `apps/server/src/api/uploads.ts`, và `~/.cloudflared/config.yml` (chỉ đọc).

U3 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài, môi trường hay biến môi trường. Mọi lựa chọn của U1 và U2 (một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường) giữ nguyên. Phần dưới chỉ ghi những gì U3 thay đổi, và ghi "không thay đổi" ở nơi đúng như vậy.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không thay đổi: một tiến trình Bun (`apps/server`) | U3 chỉ thêm route, khối nghiệp vụ MenuCatalog và màn M4, M5, M6 trong tiến trình và bản build web hiện có |
| Ingress | Không thay đổi: Cloudflare named tunnel, `restaurant.genbes.com` → `http://127.0.0.1:3000` trong `~/.cloudflared/config.yml` (cùng file còn có các hostname `poc-erp` của dự án khác, không đụng tới). Route mới `PUT/DELETE /admin/dishes/{dishId}/image` và `GET /uploads/dish-*` đi qua cùng tunnel; không cần dòng ingress, `originRequest` hay quy tắc Cloudflare mới | Thân yêu cầu tối đa 6 MB (`HARD_BODY_CAP`) rất xa dưới giới hạn thân của Cloudflare (xem "Tunnel Cloudflare" bên dưới) |
| Storage | Thư mục `data/uploads/` đã có từ U2 nay chứa thêm file ảnh món `dish-<32 hex>.<jpg\|png\|webp>`. Không thêm thư mục, bảng hay dịch vụ lưu trữ. `data/app.db` và `backups/` như U1 | NFR6.18, NFR7.5; một ảnh một file, tên ngẫu nhiên nên không lộ qua đường dẫn |
| Sao lưu | Không thay đổi cơ chế: `VACUUM INTO` trong `scripts/db-migrate.ts` chỉ sao lưu `data/app.db`, **không kèm `data/uploads/`**. Kiểm `scripts/db-migrate.ts`, `scripts/demo.ts`: không có đoạn nào chép thư mục uploads, nên ảnh món, như logo, chỉ được sao lưu khi người vận hành chép tay (mục "Dung lượng và vận hành `data/uploads/`") | NFR14.12; chủ ý: bản sao trước migration có tên theo thời điểm và tên migration, còn ảnh là file ghi một lần, tên ngẫu nhiên, không bao giờ bị sửa tại chỗ |
| Cần đổi script sao lưu? | **Không.** U3 không sửa `scripts/db-migrate.ts` ở phần sao lưu (chỉ phần kiểm trùng và `ensureNameKeys`, bên dưới). Lý do: sao lưu tự động chép `data/uploads/` sau mỗi migration sẽ nhân tới 1 GB lên mỗi trong 10 bản `backups/`, tức tới 10 GB, cho một lợi ích nhỏ (thiếu ảnh chỉ làm món hiện ô chữ cái đầu, không mất dữ liệu đặt hàng). Một câu lệnh chép tay (bên dưới) là đủ cho bản demo | Quyết định ghi lại; nếu sau này người làm muốn tự động hóa thì thêm một script `backup:uploads` riêng, ngoài phạm vi U3 |
| Migration | Một migration Drizzle mới `packages/db/drizzle/0002_u3_menu_catalog.sql` (ba cột `name_key` cho `category`, `dish`, `ingredient`; điền `name_key = lower(trim(name))` và `discount_pct = 0`; bỏ chỉ mục `ingredient_name_unique`; rồi ba chỉ mục duy nhất mới, sau bước điền). Thứ tự trong `db:migrate` và `demo`: (1) kiểm trùng tên nhóm, món, nguyên liệu chưa lưu trữ theo `lower(trim(name))` **trước** sao lưu, có trùng thì dừng, chưa sao lưu hay sửa gì; (2) sao lưu `VACUUM INTO` (chỉ khi có migration chờ); (3) áp dụng `0002`; (4) `ensureNameKeys` chạy **mỗi lần**, kể cả khi không có migration chờ, ở `db-migrate`, `demo` và `startServer` (thay `ensureTableKeys` của U2, bao gồm cả bàn) | NFR14.11, NFR14.7; chi tiết ở `reliability-design.md` mục 6 và `entities.md` |
| Environments | Không thay đổi: một môi trường | team.md |
| IaC approach | Không có | Không có tài nguyên cloud |
| Resource sizing | `HARD_BODY_CAP` của `Bun.serve` `maxRequestBodySize` đổi từ 4 MB thành **6 MB** (hằng số trong `@app/contracts`, chú thích ở `server.ts` cập nhật cùng lúc); `BODY_LIMITS` thêm route ảnh món 5 MB + 64 KB; mọi route khác giữ 64 KB, logo giữ 2 MB + 64 KB. Bộ nhớ: thân ảnh được đọc trọn vào bộ nhớ một lần (tối đa 5 MB + 64 KB mỗi yêu cầu, chỉ Quản lý gọi được), không đáng kể so với một tiến trình Bun | NFR6.20 |
| Giới hạn thời gian | `IDLE_TIMEOUT_SECONDS` = 60 trong `server.ts` giữ nguyên. Một lần tải 5 MB trên đường truyền chậm (khoảng 1 Mbps, 40 giây) vẫn nằm dưới 60 giây vì Bun tính thời gian im lặng, không tính tổng thời gian; không đổi cấu hình | Giả định cần kiểm khi chạy kiểm tay trên 4G yếu (xem `cicd-pipeline.md`) |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| SQLite | database | Không thay đổi cấu hình; migration `0002` thêm ba cột `name_key`, bỏ một chỉ mục, thêm ba chỉ mục (hai chỉ mục một phần `WHERE archived = 0`, một chỉ mục thường cho nguyên liệu) | Dữ liệu 200 món, 15 nhóm, 60 nguyên liệu là rất nhỏ so với khả năng của SQLite; không cần chỉ mục thêm cho NFR2.10 |
| Thư mục `data/uploads/` | storage (file) | Đã được tạo khi khởi động từ U2. Chỉ máy chủ ghi. Thêm tiền tố `dish-` cạnh `logo-` (`UPLOAD_PREFIXES`). Mỗi ảnh món một file, thay ảnh thì ghi file mới trước rồi xóa file cũ sau commit | Tới 200 ảnh × 5 MB = **1 GB ở trường hợp xấu nhất** (NFR8.9); xem mục dưới |
| Bus sự kiện + SSE | queue (trong tiến trình) | Không thay đổi; thêm sự kiện `dish.availability_changed` trên kênh `staff` và các kênh `session:<id>` đang mở (tối đa 41 phong bì mỗi lần đổi cờ) | Phát sau commit; lỗi phát được ghi `realtime.publish failed` (xem `monitoring-design.md`) |
| Cloudflare named tunnel | dns / load-balancer | Không thay đổi | Xem "Tunnel Cloudflare" |
| Công cụ xử lý ảnh | — | **Không dùng.** Ảnh được phục vụ nguyên byte, chỉ kiểm chữ ký (`sniffImage`) | Không có thư viện hay dịch vụ thu nhỏ ảnh; quyết định của `tech-stack-decisions.md` |
| Không dùng | cdn riêng, search, cache ngoài, bộ lưu trữ đối tượng | — | Một thư mục file là đủ cho 200 ảnh |

## Dung lượng và vận hành `data/uploads/`

**Dung lượng.** Trường hợp xấu nhất 200 ảnh × 5 MB = 1 GB, cộng một logo (≤ 2 MB). Bản demo không đặt hạn mức đĩa (NFR8.9). Ảnh được lưu nguyên byte, không thu nhỏ, nên ảnh chụp từ điện thoại 4 đến 5 MB chiếm đúng chừng đó.

| Việc | Lệnh | Ghi chú |
|---|---|---|
| Xem tổng dung lượng uploads | `du -sh data/uploads` | Chạy từ gốc repo |
| Đếm ảnh món và dung lượng | `ls data/uploads/dish-* 2>/dev/null \| wc -l` và `du -ch data/uploads/dish-* \| tail -1` | `dish-*` là ảnh món, `logo-*` là logo |
| Liệt kê 10 ảnh lớn nhất | `ls -lS data/uploads \| head -11` | Để biết món nào đang nặng |
| Xem dung lượng đĩa còn trống | `df -h .` | Cần ít nhất vài GB trống trước khi nạp 200 ảnh |
| Dọn ảnh | Trong M5: gỡ ảnh khỏi món (`DELETE /admin/dishes/{dishId}/image`) hoặc xóa món; file bị xóa ngay sau commit. Muốn dọn mồ côi (file mà không món nào trỏ tới), **dừng máy chủ rồi khởi động lại**: `purgeOrphans` xóa mọi `dish-*` và `logo-*` không được tham chiếu và ghi `uploads.purged` | Không xóa tay file trong `data/uploads/` khi máy chủ chạy; nếu xóa tay file đang được món tham chiếu thì món hiện ô chữ cái đầu (không lỗi, `GET /uploads` trả 404 trong nhật ký) |
| Hạ dung lượng hàng loạt | Tải lại ảnh nhỏ hơn cho các món nặng nhất | Bản demo không có bộ thu nhỏ ảnh; chọn ảnh vừa phải khi chụp |

**Ghép đôi uploads với cơ sở dữ liệu (U2, giữ nguyên).** `purgeOrphans` chỉ chạy khi `UPLOADS_DIR` cùng thư mục cha với `DATABASE_PATH` (mặc định cả hai dưới `data/`), hoặc khi người gọi khai báo `uploadsPaired: true` (test với cơ sở dữ liệu tạm). U3 không đổi quy tắc này; vòng dọn theo mọi tiền tố của `UPLOAD_PREFIXES` đi sau cùng điều kiện `paired` ở `server.ts`. Các test mới của U3 dùng cơ sở dữ liệu tạm cùng thư mục uploads tạm; `bun run verify` không đụng `data/uploads/` thật.

**Việc người vận hành phải chép khi sao lưu, chuyển máy hay khôi phục.** Cơ sở dữ liệu và uploads là một cặp. Chép cả hai:

```
# Sao lưu cặp (dừng máy chủ trước, hoặc chấp nhận rằng ảnh vừa tải có thể chưa có trong bản sao)
cp data/app.db backups/manual-$(date -u +%Y%m%dT%H%M%SZ).db     # chỉ khi máy chủ ĐÃ DỪNG (chế độ WAL: chép lúc đang chạy có thể bỏ sót commit); hoặc dùng bản VACUUM INTO có sẵn trong backups/
rsync -a data/uploads/ backups/uploads-$(date -u +%Y%m%d)/       # hoặc: cp -R data/uploads backups/uploads-<ngày>
```

- Chuyển máy: chép `data/app.db` **và** thư mục `data/uploads/` (giữ nguyên cả hai tên, hoặc đặt `DATABASE_PATH` và `UPLOADS_DIR` cùng thư mục cha), cộng `.env` qua kênh an toàn.
- Khôi phục: chép `backups/app-<thời điểm>-before-<migration>.db` về `data/app.db`, xóa `data/app.db-wal` và `data/app.db-shm`, rồi đặt lại thư mục uploads tương ứng. Nếu không có bản chép uploads: món có `imagePath` mà file không còn vẫn trả 200 ở `GET /menu` và hiện ô chữ cái đầu (NFR14.12); thêm ảnh lại trong M5. Ngược lại, **file `dish-*` trong `data/uploads/` mà bản cơ sở dữ liệu được khôi phục không tham chiếu sẽ bị xóa ở lần khởi động kế tiếp** (`purgeOrphans`), vì vậy nếu cần giữ chúng, chép ra ngoài trước khi khởi động.
- Trường hợp ngoại lệ cần nhớ: khôi phục một bản sao **cũ hơn** trong khi uploads **mới hơn** làm các ảnh mới bị dọn (chúng mồ côi theo cơ sở dữ liệu cũ). Chép trước nếu muốn giữ.

## Tunnel Cloudflare

| Chủ đề | Quyết định hay giả định | Cách kiểm |
|---|---|---|
| Cấu hình tunnel | **Không thay đổi.** `~/.cloudflared/config.yml` đã có `restaurant.genbes.com → http://127.0.0.1:3000`; ảnh đi cùng hostname và cổng | Không có thay đổi nào ngoài repo |
| Thân tải ảnh 5 MB qua tunnel | **Giả định cần kiểm:** Cloudflare gói miễn phí giới hạn thân yêu cầu ở 100 MB, nên 5 đến 6 MB (tối đa `HARD_BODY_CAP` = 6 MB) nằm trong giới hạn; `cloudflared` không đặt trần thân riêng cho dịch vụ HTTP. Chưa xác minh từ tài liệu hiện hành trong stage này | Kiểm tay trước khi đóng Unit: tải một ảnh 5 MB qua `PUBLIC_BASE_URL` (không qua `localhost`) từ điện thoại và từ máy tính; kỳ vọng thành công, không `413` từ Cloudflare. Phân biệt: `413` của Bun trả trước ApiLayer nên không kèm phong bì lỗi JSON của ứng dụng; ảnh quá 5 MB nhưng ≤ 6 MB cho `400` ở ô ảnh, có dòng `request` với `errorCode` |
| Thời gian chờ tải chậm | **Giả định cần kiểm:** Cloudflare có thời gian chờ đọc thân yêu cầu (mặc định proxy khoảng 100 giây chờ phản hồi) dài hơn 40 giây của một lần tải 5 MB ở 1 Mbps; `IDLE_TIMEOUT_SECONDS` = 60 của Bun là im lặng, không phải tổng | Kiểm tay trên 4G yếu một lần; nếu hỏng thì ghi vào memory của stage và chọn ảnh nhỏ hơn |
| Lưu đệm ảnh ở edge | `GET /uploads/{file}` trả `Cache-Control: public, max-age=31536000, immutable` (U2, `apps/server/src/api/uploads.ts`), và `nosniff`. Ảnh `.jpg/.png/.webp` thuộc nhóm đuôi file mà Cloudflare mặc định cho lưu đệm, nên có thể được giữ ở edge; **giả định cần kiểm**, không có quy tắc Cloudflare nào do repo quản lý | `curl -sI https://restaurant.genbes.com/uploads/dish-<hex>.jpg` hai lần, đọc `cf-cache-status` (`MISS` rồi `HIT` là có lưu đệm; `DYNAMIC` là không, cũng chấp nhận được) |
| Hệ quả của lưu đệm với đổi ảnh | An toàn: mỗi lần tải ảnh sinh **tên file mới** (`dish-<hex>` ngẫu nhiên), nên URL mới không trùng URL đã lưu đệm; không cần xóa đệm (purge) khi thay ảnh. `immutable` đúng vì nội dung của một tên không bao giờ đổi | Test của U2 đã khẳng định tên đổi khi thay logo; U3 dùng chung `newUploadName` |
| Hệ quả với xóa ảnh | Sau khi gỡ ảnh, bản đã lưu đệm ở edge hoặc ở điện thoại có thể còn được phục vụ đến hết `max-age` nếu ai đó giữ URL cũ. Ảnh món không phải bí mật (menu công khai cho khách), nên chấp nhận; không dựng cơ chế purge | Ghi nhận rủi ro thấp |
| Tải thân qua `cloudflared` | `cloudflared` truyền thân cho origin theo luồng; không cần `originRequest` mới | Kiểm cùng lần kiểm 5 MB ở trên |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| `data/uploads/` | U2 (tạo thư mục, logo) | U3 (ảnh món, tiền tố `dish-`) | Tiền tố tên file trong `UPLOAD_PREFIXES`; mỗi khối chỉ dọn file có tiền tố của mình (`purgeOrphans(uploadsDir, prefix, keep, warn)`); đuôi cho phép theo tiền tố trong `UPLOAD_EXTENSIONS` (`dish` không nhận `svg`) |
| Bảng `BODY_LIMITS` và `HARD_BODY_CAP` | U2 | U3 (tải ảnh món) | Thêm route lớn là thêm một dòng ở `@app/contracts`; `HARD_BODY_CAP` luôn lớn hơn mọi giới hạn route |
| Cơ sở dữ liệu `data/app.db`, migration `0002` | U1 (lược đồ gốc), U2 | U3 (bảng `category`, `dish`, `ingredient` đã thuộc U1; U3 thêm cột) | Chỉ `scripts/db-migrate.ts` và `startServer` áp dụng migration |

## Biến môi trường

**U3 không thêm biến môi trường nào.** `UPLOADS_DIR` đã có từ U2 và dùng chung cho cả `logo-` và `dish-`; `PORT`, `DATABASE_PATH`, `PUBLIC_BASE_URL`, `ALLOWED_ORIGINS`, `TUNNEL_NAME`, `LOG_LEVEL` và `SEED_STAFF_PASSWORD` giữ nguyên. Vì vậy `.env.example`, `scripts/public-env.txt`, danh sách `CONFIG_VARS` trong `config.ts` và `.gitignore` (`data/`, `.env`, `.env.*`) **không đổi**, và `scan-secrets` giữ nguyên (NFR7.5). U3 không dùng khóa AI.

## Cấu trúc thư mục liên quan hạ tầng

| Đường dẫn | Có trong git | Thay đổi của U3 |
|---|---|---|
| `data/uploads/` | Không | Thêm file `dish-*` (đã bị git bỏ qua cùng `data/`) |
| `packages/db/drizzle/0002_u3_menu_catalog.sql`, `meta/0002_snapshot.json`, `meta/_journal.json` | Có | Thêm migration |
| `scripts/db-migrate.ts` | Có | Đổi: `findDuplicateNames` trước sao lưu, `DuplicateNamesError`, `ensureNameKeys` mỗi lần chạy, in dòng JSON `name_keys.updated` hoặc `name_keys.conflict` |
| `scripts/latency-report.ts` | Có | Đổi: ngưỡng riêng cho `PUT` ảnh món (≤ 3 giây) và `GET /uploads` (≤ 200 ms), p95 riêng của `GET /menu` (xem `monitoring-design.md`) |
| `scripts/seed-large-menu.ts` | Có (file mới) | Mới: nạp 15 nhóm, 60 nguyên liệu, 200 món cho NFR8.7, NFR8.8 và NFR2.10; dùng hàm `nameKey` dùng chung; chỉ chạy khi cơ sở dữ liệu là bản demo, không bao giờ trên dữ liệu thật |
| `scripts/demo.ts` | Có | Đổi nhỏ: gọi hàm mới (đã gọi qua `migrateAndEnsureKeys`); in cùng dòng `name_keys.*` |
| `apps/server/src/server.ts` | Có | Đổi: gọi `ensureNameKeys`; vòng dọn theo mọi tiền tố, ghi `uploads.purged` kèm `prefix`; cập nhật chú thích trần 6 MB |
| `scripts/public-env.txt`, `.env.example`, `.gitignore` | Có | Không đổi |
