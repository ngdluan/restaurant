# Thiết kế độ tin cậy — U2 `u2-staff-shop-floor`

Nguồn: `reliability-requirements.md` và `scalability-requirements.md` của U2 (NFR4.3–NFR4.5, NFR5.2, NFR8.5, NFR8.6, NFR14.7); nền độ tin cậy của U1 (`writeTx` = `BEGIN IMMEDIATE`, thân giao dịch đồng bộ không `await`, Idempotency theo hợp đồng, `db:migrate` có `VACUUM INTO`).

## 1. Giao dịch cho thao tác quản trị (NFR4.3)

Mọi thao tác ghi của U2 dùng `writeTx` của U1, thân đồng bộ:

| Thao tác | Trong giao dịch |
|---|---|
| Tạo tài khoản | đọc người thao tác, chuẩn hóa tên, kiểm trùng, băm mật khẩu **trước** giao dịch (băm chậm nên không giữ khóa ghi), chèn |
| `PATCH` tài khoản | đọc lại hàng đích, `assertCanManage`, cập nhật, thu hồi phiên nếu khóa hoặc đặt lại mật khẩu |
| Tạo hoặc sửa bàn | tính `nameKey`, kiểm trùng trong các bàn chưa lưu trữ, ghi |
| Xóa bàn | đọc `openSessionCount` và `hasSessionHistory`, rồi xóa hoặc lưu trữ |
| Sửa thông tin quán | ghi `ShopSettings` |

Băm mật khẩu (argon2id, vài trăm ms) chạy ngoài giao dịch vì thân giao dịch không được `await`; kết quả băm truyền vào giao dịch. Nhờ khóa ghi ngay từ đầu (`BEGIN IMMEDIATE`), hai yêu cầu cùng tên được tuần tự hóa: yêu cầu thứ hai thấy bản ghi của yêu cầu đầu rồi nhận 409. Chỉ mục duy nhất (`username`, `nameKey`) là lớp chặn cuối nếu kiểm ở mã có sót.

## 2. Logo (NFR4.4, NFR8.6)

Quy trình ghi file và giao dịch ở `security-design.md` mục 2. Phần độ tin cậy:

- **Dọn file mồ côi khi khởi động** (chỉ khi thư mục uploads đã ghép đôi với cơ sở dữ liệu đang mở, xem `infrastructure-design/infrastructure-specification.md`; test dùng thư mục uploads tạm, nên không bao giờ đụng `data/uploads/` thật): `purgeOrphanLogos(db, uploadsDir)` liệt kê file khớp `^logo-[0-9a-f]{32}\.[a-z]+(\.tmp)?$` trong `data/uploads/` và xóa mọi file không bằng `ShopSettings.logoPath` hiện tại (kể cả file `.tmp` dở dang). Chỉ chạm tiền tố `logo-`, nên ảnh món của U3 (tiền tố khác) không bao giờ bị xóa nhầm. Lỗi xóa một file chỉ ghi cảnh báo.
- **File thiếu:** khi `getShop` dựng URL logo, kiểm `existsSync(join(uploadsDir, logoPath))`; thiếu thì trả không có logo (giao diện hiện chữ cái đầu, BR12.5) và ghi một cảnh báo mỗi lần khởi động chứ không mỗi yêu cầu. Chi phí là một lần `stat` mỗi lần đọc quán, nhỏ ở quy mô NFR8.
- **Sao lưu:** `VACUUM INTO` của U1 không kèm thư mục `data/uploads/`. Hướng dẫn vận hành ghi rõ: sao lưu hay khôi phục logo là sao chép thư mục này.

## 3. Thu hồi quyền trên kênh SSE (NFR5.2)

Hiện trạng U1: heartbeat 15 giây kiểm phiên còn hiệu lực và tài khoản còn `active`, chưa kiểm vai trò.

Thiết kế hai lớp, không thêm truy vấn theo từng kết nối:

1. **Kiểm lại ngay sau commit.** `packages/core` không gọi `apps/server`. StaffAccess đẩy một `DomainEvent` `AccountAccessChanged { staffAccountId }` vào `tx.events`, được phát sau commit như mọi sự kiện của U1; Realtime (trong `apps/server`) đăng ký sự kiện này và đọc lại tài khoản rồi phiên của các kết nối thuộc tài khoản đó, đóng kênh nào không còn hợp lệ. Cách này thu hồi gần như tức thì.
2. **Kiểm ở nhịp heartbeat (chốt chặn).** Mỗi kết nối giữ `staffToken` (cookie) như ở U1. Mỗi nhịp 15 giây, Realtime gom băm token của mọi kết nối nhân viên đang mở và chạy **một** truy vấn nối `staff_session` (theo băm token, nên biết phiên nào thuộc kết nối nào) với `staff_account`, rồi với mỗi kết nối kiểm: phiên chưa hết hạn hay thu hồi, tài khoản `active`, và vai trò hiện tại nằm trong danh sách vai trò được mở loại kênh đó (cùng bảng `x-roles` dùng lúc mở kênh, đặt thành bảng `CHANNEL_ROLES`). Không đạt thì đóng kênh. Ở NFR8 (≤ 60 kết nối) đây là một truy vấn nhỏ mỗi 15 giây.

Cả hai lớp đều ghi một dòng nhật ký có lý do (`locked`, `role-changed`, `session-ended`), theo NFR14.10.

## 4. Gửi lại và Idempotency (NFR4.5)

`POST /admin/accounts` và `POST /admin/tables` dùng cơ chế Idempotency theo hợp đồng của U1: khóa (`actorKind`, `actorId`, `method`, `routeTemplate`, `key`), băm thân, savepoint hoàn tác khi 4xx. Gửi lại cùng khóa trả cùng kết quả, không tạo bản ghi thứ hai. Chú ý một chi tiết: thân của `POST /admin/accounts` chứa mật khẩu; Idempotency chỉ lưu **băm thân** (SHA-256), nên mật khẩu không nằm trong bản ghi; còn `responseBody` lưu bản phản hồi đã lọc (không có băm mật khẩu). `PUT /admin/shop`, `PUT` và `DELETE /admin/shop/logo`, `PATCH`, `DELETE` bàn tự chúng idempotent về **trạng thái cuối** (cùng ảnh, cùng giá trị): gửi lại không tạo bản ghi thứ hai, nhưng tên file logo và `logoVersion` có thể đổi sau lần gửi lại; NFR4.5 được hiểu theo trạng thái cuối, không theo từng byte phản hồi.

**Đường đi của các route này.** Chúng vẫn là route `write`, đặt `idempotency: false`; không đi qua `route.handle`. `runRoute` mở `writeTx` như mọi route `write` và **đọc lại actor trong giao dịch** (NFR5.1 của U1) trước khi gọi `write`, nên `assertCanManage` luôn chạy với vai trò hiện tại. `runIdempotent` được tách: với `idempotency: false` nó chỉ mở giao dịch, đọc lại actor và gọi `write`, không đọc hay ghi bảng khóa, nên bảng không phình với thân 2 MB và cũng không yêu cầu header `Idempotency-Key`. Cả `POST` tạo vẫn giữ khóa.

**Logo: ba pha.** (1) `prepare` (ngoài giao dịch): đọc thân, kiểm, ghi file tạm, đổi tên thành `logo-<hex>.<ext>`; (2) `write` (trong giao dịch): cập nhật `ShopSettings`, đọc `logoPath` cũ ra `tx.afterCommit`; (3) sau commit: xóa file cũ. Nếu `write` hoặc commit lỗi, `runRoute` gọi `cleanup(prepared)` xóa file mới. `RouteDef` thêm `cleanup?: (prepared) => void` cho việc đó.

## 5. Migration (NFR14.7)

Một migration SQL của Drizzle:

1. `ALTER TABLE shop_settings ADD logo_mime`, `ADD logo_version INTEGER NOT NULL DEFAULT 0`;
2. `ALTER TABLE dining_table ADD name_key TEXT NOT NULL DEFAULT ''`;
3. `UPDATE dining_table SET name_key = lower(trim(name))` (đủ cho tên ASCII đã có);
4. `DROP INDEX dining_table_active_name`; `CREATE UNIQUE INDEX dining_table_active_name_key ON dining_table(name_key) WHERE archived = 0`.

`migrateWithBackup` thoát sớm khi không còn migration chờ, nên một bước chuẩn hóa chỉ chạy "sau khi áp dụng" sẽ không bao giờ chạy lại nếu nó hoàn tác. Vì vậy bước chuẩn hóa không phụ thuộc vào migration:

- **Trước khi áp dụng** (trong `migrateWithBackup`, chỉ khi còn migration chờ): nếu bảng `dining_table` tồn tại (kiểm `sqlite_master`; cơ sở dữ liệu mới thì bỏ qua) chạy truy vấn `SELECT lower(trim(name)) k, group_concat(name) FROM dining_table WHERE archived = 0 GROUP BY k HAVING count(*) > 1`. Có kết quả thì dừng, in các tên trùng; chưa sao lưu hay sửa gì. Chỉ mục duy nhất trên khóa gần đúng ASCII được tạo bởi migration, nên kiểm này chặn trước lỗi tạo chỉ mục.
- **`ensureTableKeys(db)`: bước độc lập, idempotent.** Chạy ở **mỗi** lần `db:migrate` (kể cả khi không có migration chờ) và mỗi lần máy chủ khởi động, trước khi nhận yêu cầu. Nó tính khóa đầy đủ (NFC, chữ thường theo tiếng Việt) cho mọi bàn chưa lưu trữ; nếu các khóa mới trùng nhau thì không sửa gì, báo tên trùng và `db:migrate` thoát mã lỗi, còn máy chủ từ chối khởi động. Nếu không trùng, cập nhật trong một giao dịch theo hai pha (đặt hàng đổi sang khóa tạm `\u0000<id>`, rồi sang khóa cuối) để chỉ mục duy nhất không bị va chạm giữa chừng. Khi mọi khóa đã đúng thì không làm gì, nên chạy lại là an toàn. Một lần thất bại nên được sửa tên bàn rồi chạy lại: bước này chạy lại thật, không bị migration "đã áp dụng" che.
- Quy trình sao lưu và quay lui khác giữ nguyên như U1 (NFR14.2).

## 6. Hạ tầng dùng chung

U2 không thêm tiến trình hay hàng đợi. Lỗi ở một thao tác quản trị trả 500 `INTERNAL` như mọi route khác và không ảnh hưởng ca phục vụ đang chạy.
