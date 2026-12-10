# Tóm tắt Code Generation — U3 `u3-menu-catalog`

## Trạng thái

**Cả 14 bước của plan đã xong** (checkbox đã tích). `bun run verify` xanh, **exit 0**: Biome không lỗi, `tsc --noEmit` cả 6 gói, `bun test` **470 pass, 0 fail**, build `apps/web`, `scan-secrets: ok`. (Sau U2 là 240 test; U3 thêm khoảng 230.) Test U1+U2 hồi quy được chạy lại sau các bước 2, 4, 5, 8: đều xanh.

## Đã xây

- **Dữ liệu**: migration `0002_u3_menu_catalog` (cột `name_key` cho category, dish, ingredient; chỉ mục duy nhất từng phần theo `archived = 0`); `nameKey` dùng chung (trim, NFC, lowercase `vi`); `ensureNameKeys` và kiểm trùng tên trước migration trong `scripts/db-migrate.ts`.
- **Contracts**: hàm `discountPct` dùng chung (server tính, làm tròn gần nhất nửa lên, không trần 90%), mã lỗi `NAME_TAKEN`, schema và sự kiện `dish.availability_changed`.
- **Core `menu-catalog`**: nhóm, nguyên liệu, món (xóa thì archive nếu từng đặt hoặc còn trong giỏ, ngược lại xóa hẳn), ảnh món (PUT/DELETE, dọn file mồ côi), availability (Waiter được `soldOut`, không được `hidden`; phát sự kiện sau commit tới staff và các phiên mở).
- **Server**: 15 route trong `api/menu-routes.ts`; `bodyKind: "raw"`; `HARD_BODY_CAP` 6 MB, thân quá 5 MB thành 400 trên trường `image`; `/uploads` nhận tiền tố `dish-` (không bao giờ svg); `writeTx` không biến sink ném lỗi thành 500; dọn mồ côi khi khởi động.
- **Web**: M4 (menu), M5 (form món, tạo và sửa), M6 (nguyên liệu); thẻ món và chi tiết món (C1, C2) có nhãn giảm giá, "Sold out", ô chữ cái khi thiếu ảnh; client Realtime cập nhật availability cục bộ và tải lại menu khi nối lại.
- **Script**: `latency-report.ts` tách dòng cho PUT ảnh (≤ 3 s), `GET /uploads` (≤ 200 ms), `GET /menu` (≤ 300 ms); `seed-large-menu.ts` (15 nhóm, 60 nguyên liệu, 200 món, từ chối DB không phải demo).

File đầy đủ: xem `source-manifest.json`.

## Test

| Lớp | Test chính |
|---|---|
| db | `migration-0002`, `name-keys`, `write-tx-sink` |
| contracts | `discount`, `contracts` |
| core | `admin-categories` 19, `admin-ingredients` 10, `admin-dishes` 19, `dish-image` + `availability` 15, `menu-catalog`, `uploads` |
| server | `menu-routes` 12, `menu-sse` 3, `menu-admin-log` 3, `menu-purge` 1, `body-limit`, `uploads`, `e2e/menu` 3, `menu-perf` 2 |
| web | `m4` 9, `m5` 10, `m6` 6, `dish-card` 11, `c1-realtime` 7, `no-raw-html` 7, `admin-client` 9 |
| scripts | `latency-report`, `seed-large-menu` |

Tất cả test dùng DB tạm và thư mục uploads tạm, không đụng `data/app.db` hay `data/uploads/`.

## Sai khác so với plan

Chi tiết có dấu thời gian ở `memory.md` mục Deviations. Chính:

- Tra cứu cart_line và table_session được tiêm vào core dưới dạng tham số (`dishInAnyCart`, `openSessionIds`) vì luật Biome chặn khối `menu-catalog` import bảng của khối khác.
- Tên action ảnh là `dish.image.put` / `dish.image.delete`.
- `PATCH /admin/categories/{id}` trả cả danh sách đã đánh số lại; `PATCH /dishes/{id}/availability` trả `AdminDishView`.
- Màn sửa món là `_staff.m5_.$dishId.tsx` (tên có `_` để không lồng dưới m5).
- Availability phía client nằm trong `RealtimeModel.availability`, giữ qua snapshot cùng epoch; C1/C2 dùng hook `useLiveMenu()`.
- `scripts/seed-large-menu.ts` không dùng `drizzle-orm` (không phải dependency gốc), đọc bảng nhỏ rồi so khớp trong bộ nhớ.
- `traceability.json`: viết lại sau review vòng 1, mỗi ID trỏ một file thực sự cài đặt nó; AC3.1.4/3.1.5 N/A sang `u4-sessions-cart`, AC3.1.6/3.1.7, NFR8.1, NFR8.9, NFR14.12 là Deferred (kiểm tay hoặc tài liệu vận hành), NFR2.4 N/A (đăng nhập không đổi). Sensor `pass: true`.
- AC7.1.3: "giảm 95% bị từ chối (0-90)" trong stories.md không áp dụng, vì Q6 chốt server tự tính, không trần 90%. AC7.1.5: chỉ làm nhãn Best Pick; danh sách "Suggested for you" thuộc U7.
- Sau review vòng 1: cờ availability không còn được giữ qua snapshot (mỗi snapshot làm menu tải lại, cờ mới chỉ từ sự kiện sau đó); thẻ Sold out mờ cả thẻ; C1 sắp món theo `nameKey` như M4; thêm test hạ vai trò Manager; thông báo kiểm trùng trước migration nói rõ chỉ kiểm gần đúng. Chi tiết ở `memory.md`. Hiện `bun test` 474 pass.

## Người làm cần làm

1. Cập nhật `requirements.md` và `stories.md` theo thay đổi giảm giá (server tự tính `discountPct`, làm tròn nửa lên, không trần 90%).
2. Sửa 6 tài liệu thượng nguồn nêu ở `functional-spec.md` mục "Sửa tài liệu thượng nguồn".
3. Kiểm tay qua tunnel trên điện thoại: tải ảnh món, nhãn giảm giá và "Sold out" trên C1, Waiter đặt hết món và điện thoại khách thấy ngay; chạy `bun scripts/seed-large-menu.ts` rồi `bun run demo` để xem M4/C1 với 200 món, rồi `bun scripts/latency-report.ts logs/demo-<time>.log`.
4. Khi sao lưu, chép cả `data/uploads/` (script migrate chỉ sao lưu file SQLite).
