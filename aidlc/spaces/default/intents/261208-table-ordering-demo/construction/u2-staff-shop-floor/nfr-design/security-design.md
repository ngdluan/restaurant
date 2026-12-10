# Thiết kế bảo mật — U2 `u2-staff-shop-floor`

Nguồn: `security-requirements.md` của U2 (NFR6.10–NFR6.16, NFR7.4), `rules.md` (BR11–BR14), nền bảo mật của U1 (`construction/u1-walking-skeleton/nfr-design/security-design.md`: chuỗi ApiLayer 7 bước, token băm, cookie, giới hạn đăng nhập). Chuỗi 7 bước, cookie, giới hạn đăng nhập và lọc nhật ký của U1 không đổi; mục này chỉ ghi phần U2 thêm hoặc thay.

## 1. Giới hạn thân yêu cầu theo route (NFR6.16, NFR6.7)

Hiện trạng của U1: `Bun.serve` đặt `maxRequestBodySize = MAX_BODY_BYTES + 1024` (≈ 65 KB), `app.ts` từ chối `Content-Length` > 64 KB bằng 413, và `readBody` đọc cả thân thành chuỗi trước khi đo. Cả ba chỗ đều không đón nổi file logo 2 MB, và `readBody` đọc hết thân vào bộ nhớ trước khi từ chối.

Thiết kế:

| Lớp | Thay đổi |
|---|---|
| `Bun.serve` | `maxRequestBodySize` = 4 MB (`HARD_BODY_CAP`). Đây là trần cuối: thân lớn hơn bị Bun trả 413 trơn, không qua ApiLayer |
| Bảng giới hạn theo route | Một bảng `BODY_LIMITS` trong `@app/contracts` khóa theo `"METHOD routeTemplate"`: mặc định `MAX_BODY_BYTES` (64 KB); ngoại lệ duy nhất `"PUT /admin/shop/logo"` = 2 MB + 64 KB (`LOGO_BODY_BYTES`) |
| Bước 1 của ApiLayer (`app.ts`) | Nếu `Content-Length` khai báo vượt giới hạn của route: route thường trả 413 `PAYLOAD_TOO_LARGE`; route logo trả 400 `VALIDATION_FAILED` với `fields.logo` (khớp AC1.2.3). Route được xác định từ method và đường dẫn trước khi tới Elysia |
| Đọc thân | Thay `request.text()` bằng `readLimited(request, limit)`: đọc `request.body` theo từng đoạn, cộng dồn số byte và hủy luồng ngay khi vượt `limit`, kể cả khi không có `Content-Length` (chunked). Vượt giới hạn thì ném lỗi như trên. Bộ nhớ tối đa theo `limit`, không theo kích thước thân gửi lên |
| Route logo | Dùng `readLimited` rồi dựng `new Response(bytes, { headers: { "content-type": <gốc> } }).formData()` để lấy phần `logo`. Không dùng `request.formData()` trực tiếp, vì nó đọc cả thân trước khi ta kiểm |

**Thay đổi `runRoute` và `RouteDef` (`pipeline.ts`).** Hiện `runRoute` luôn gọi `readBody` (`request.text()` rồi `JSON.parse`) sau `authorize` và trước `write` hoặc `handle`. Một thân multipart sẽ hỏng ở đó hoặc bị đọc hết trước khi route chạy. `RouteDef` thêm ba trường:

| Trường | Ý nghĩa |
|---|---|
| `bodyKind?: "json" \| "multipart"` | Mặc định `json`. `multipart`: `runRoute` bỏ `readBody` và `validate`; thân được đọc trong `prepare` |
| `prepare?: (ctx) => Promise<Prepared>` | Bước bất đồng bộ chạy sau `authenticate` và `authorize` (vì thế khách chưa đăng nhập không đẩy được 2 MB vào bộ nhớ), trước giao dịch. Route logo đọc thân bằng `readLimited`, lấy `formData`, kiểm `sniffImage`, ghi file tạm rồi đổi tên; trả về `{ newFile, mime }` |
| `idempotency?: false \| IdempotencyOptions` | Kiểu hiện có `IdempotencyOptions` mở rộng thêm `false`: route `write` không cần khóa `Idempotency-Key` |

Kết quả của `prepare` được `runRoute` đưa cho `write` qua trường `ctx.prepared` (kiểu `Prepared` theo từng route) và cho `cleanup(prepared)`; `write(tx, ctx)` đọc `ctx.prepared`.

Giới hạn theo route dùng chung `readBody` cho JSON: nó tra `BODY_LIMITS` theo `route.method + route.path` và đọc bằng `readLimited` thay cho `request.text()`.

Thân lớn hơn 4 MB nhận 413 của Bun, không có phong bì lỗi. Giao diện M8 xử lý: kiểm `file.size` trước khi gửi (hiện thông báo AC1.2.3 dưới ô Upload mà không gọi mạng) và coi 413 từ route logo cũng là lỗi logo.

## 2. Kiểm tra và lưu file logo (NFR6.14, BR12.2, BR12.3)

Hàm thuần `sniffImage(bytes): { mime, ext } | null` trong `packages/core/src/shop-profile/`:

| Định dạng | Cách nhận |
|---|---|
| PNG | 8 byte đầu `89 50 4E 47 0D 0A 1A 0A` |
| JPEG | 3 byte đầu `FF D8 FF` |
| WebP | `RIFF` ở byte 0–3 và `WEBP` ở byte 8–11 |
| SVG | Giải mã 4 KB đầu bằng UTF-8 (có nghiêm ngặt); bỏ BOM, khoảng trắng, khai báo `<?xml ...?>`, chú thích `<!-- -->` và `<!DOCTYPE ...>` (kể cả DOCTYPE có `[...]` thì từ chối vì có thực thể); phần tử đầu tiên phải là `<svg` (không phân biệt hoa thường) |

Không có `Content-Type` nào được tin. File kích thước 0 hoặc > 2 MB bị từ chối. Mọi lỗi cùng một thông báo, trên trường `logo`.

Ghi file:

1. Tên `logo-<32 ký tự hex ngẫu nhiên>.<ext>` (`crypto.getRandomValues`, 128 bit), trong `data/uploads/`; thư mục được tạo khi khởi động.
2. Ghi vào `data/uploads/<tên>.tmp` rồi đổi tên thành tên đích (cùng thư mục, nên đổi tên là nguyên tử).
3. Trong một giao dịch ghi (`writeTx`): cập nhật `logoPath`, `logoMime`, `logoVersion + 1`.
4. Sau commit thành công: xóa file cũ (nếu có); lỗi xóa chỉ ghi cảnh báo.
5. Nếu bước 3 lỗi: xóa file mới, giữ `ShopSettings` như cũ (NFR4.4).

## 3. Phục vụ file (NFR6.15, BR12.3)

`GET /uploads/:file` là route công khai nằm cạnh route web, trước route trả giao diện:

1. Tên phải khớp `^[A-Za-z0-9._-]+$` và, với file của U2, `^logo-[0-9a-f]{32}\.(png|jpg|webp|svg)$`; Elysia đã giải mã phần trăm, nên kiểm sau giải mã và từ chối nếu chứa `/`, `\`, `..` hay NUL. Không khớp thì 404.
2. Đường dẫn đích dựng bằng `join(uploadsDir, file)` rồi kiểm lại chuỗi kết quả bắt đầu bằng `uploadsDir + sep`.
3. `Content-Type` suy từ phần đuôi (ánh xạ cố định), không từ nội dung.
4. Header: `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=31536000, immutable` (tên đổi mỗi lần đổi logo nên lưu đệm lâu là an toàn). SVG thêm `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`. Mọi phản hồi vẫn nhận bộ header bảo mật chung của U1.
5. Giao diện hiển thị logo chỉ qua `<img src="/uploads/...?v=N">`; Biome tiếp tục cấm `dangerouslySetInnerHTML`.

Mẫu tên không viết rải rác mà đến từ một bảng `UPLOAD_PREFIXES` trong `@app/contracts` (`{ logo: "logo-" }`; U3 thêm tiền tố ảnh món). Route chỉ phục vụ tên khớp `^(<tiền tố>)[0-9a-f]{32}\.(png|jpg|webp|svg)$` dựng từ bảng này, và phần dọn file (`reliability-design.md`) dùng cùng bảng nên không khối nào xóa file của khối khác.

## 4. Phân quyền quản trị (NFR6.10, NFR6.11)

- Bảng `x-roles` (`@app/contracts`) là nguồn duy nhất. Code Generation của U2 thêm các dòng: `PUT /admin/shop/logo`, `DELETE /admin/shop/logo`, `GET /admin/tables` cho `[SA, M]`; đổi `PUT /admin/shop` thành JSON; `GET /uploads/{file}` công khai.
- Phạm vi hẹp hơn (Manager chỉ Waiter, Kitchen) nằm trong hàm `assertCanManage(actor, target, change)` của StaffAccess, là hàm thuần nhận vai trò người thao tác, tài khoản đích (`role`, `isOwner`, `id`) và loại thay đổi. Cả `POST` và `PATCH` đều gọi nó **bên trong** giao dịch ghi, sau khi đọc lại hàng đích, để vai trò của đích không đổi giữa lúc kiểm và lúc ghi (BR11.10).
- Hàm trả một trong: cho phép, `FORBIDDEN` hoặc `NOT_FOUND` (đích ngoài phạm vi xem được của Manager, để không lộ sự tồn tại).
- Test bảng chạy mọi tổ hợp vai trò người thao tác × loại đích × loại thay đổi từ một bảng dữ liệu, cộng cột "khách" và "chưa đăng nhập".

## 5. Mật khẩu và thông tin nhạy cảm (NFR6.12)

- Schema đầu vào đặt giới hạn trong `@app/contracts`: `username` đã chuẩn hóa khớp `^[a-z0-9._]{3,40}$`, `password` và `newPassword` dài 8–128, `displayName` 1–60.
- Băm bằng `Bun.password.hash` (argon2id) như U1; so sánh giữ nguyên đường đăng nhập của U1.
- Phản hồi tài khoản dựng từ danh sách trường cho phép (`staffAccountId`, `username`, `displayName`, `role`, `status`, `isOwner`, `createdAt`), không bao giờ trả cả hàng.
- Bộ lọc nhật ký của U1 che giá trị theo hậu tố tên khóa (`Password`, ...), nên `newPassword` và `password` được che. Test nhật ký (NFR14.9) xác nhận không có chuỗi mật khẩu thử nào xuất hiện.

## 6. Thu hồi quyền (NFR6.13)

- **Khóa và đặt lại mật khẩu:** trong cùng giao dịch, `UPDATE staff_session SET revokedAt = now WHERE staffAccountId = ? AND revokedAt IS NULL`.
- **Đổi vai trò:** không thu hồi phiên (BR11.5: vai trò đọc lại mỗi yêu cầu).
- **SSE:** thiết kế ở `reliability-design.md` mục 3 (kiểm lại ngay sau commit và ở mỗi nhịp heartbeat).

## 7. Quyết định không làm (NFR6.10–NFR6.16 ghi rõ)

Không thêm giới hạn tốc độ cho route quản trị; không thêm nhật ký kiểm toán bền vững. Lý do và phạm vi ở `security-requirements.md`.
