# Kế hoạch MVP — Lát cắt U1 "Một ca phục vụ hoàn chỉnh"

Trạng thái: **BẢN NHÁP TRÌNH DUYỆT** — chưa triển khai tính năng, chỉ dựng nền repo.

## 1. Phạm vi (In scope)

Ứng dụng đặt món tại bàn cho một quán, chạy hoàn toàn trên mạng local (LAN), dữ liệu SQLite.

1. **Settings quán**: quản lý sửa tên quán, logo (upload hoặc URL), thông tin hiển thị cơ bản. Ảnh/logo lưu trong thư mục `data/uploads`, DB chỉ lưu đường dẫn.
2. **Phiên phục vụ chia bàn**: quản lý mở phiên `1-A` và `1-B` trên cùng một bàn vật lý "Bàn 1". Mỗi phiên có vòng đời: `open → ordering → checkout → closed`.
3. **QR có thời hạn**: mỗi phiên sinh một token QR (TTL mặc định 4 giờ, quản lý hủy được). Khách quét bằng điện thoại (chung mạng LAN với máy chủ) để xem menu và xác nhận đơn **của phiên đó**. Token chỉ đọc menu + đặt món, không thấy gì khác.
4. **Phục vụ đặt hộ**: nhân viên có role `server` (được cấp quyền `order_on_behalf`) chọn phiên, đặt món thay khách; món đặt hộ được đánh dấu `ordered_by = staff`.
5. **Bếp**: nhận đơn theo thứ tự, chuyển trạng thái món `new → preparing → ready → served`.
6. **Checkout từng phiên**: quản lý/phục vụ checkout riêng `1-A` (trong khi `1-B` vẫn đặt món được). Checkout thu hồi token QR của phiên đó, đơn hàng chuyển sang chỉ-đọc.
7. **SSE realtime**: kênh `session:{id}`, `kitchen`, `manage`. Bếp nhận đơn mới, khách thấy trạng thái món, quản lý thấy tổng quan. Reconnect có `Last-Event-ID` + buffer sự kiện.

## 2. Ngoài phạm vi (backlog có thứ tự, xem §7)

Kho/nguyên liệu, đặt chỗ, SSO/đăng ký khách, thiết bị tại quán, cấu hình quán nâng cao (ngôn ngữ, quảng cáo idle, phân quyền chi tiết), AI tư vấn (ADK).

## 3. Tiêu chí nghiệm thu (Acceptance Criteria)

Kịch bản E2E, mỗi mục là một test tự động (API) hoặc script kiểm thử tay có checklist:

- **AC1 Mở phiên**: đăng nhập `manager` → mở `1-A` và `1-B` trên Bàn 1 → hai QR khác nhau, mỗi QR có TTL hiển thị.
- **AC2 Khách qua QR**: quét QR `1-A` (token còn hạn) → thấy menu theo nhóm, tìm kiếm được, đặt 2 món → đơn ở trạng thái `pending_customer` → xác nhận → `confirmed`, xuất hiện ở màn bếp.
- **AC3 Token hết hạn**: sau TTL, request bằng token cũ trả 401; menu không truy cập được.
- **AC4 Phục vụ đặt hộ**: `server` (có quyền) chọn `1-B` → đặt món hộ → đơn ghi rõ `ordered_by=staff`, bếp nhận như thường.
- **AC5 Bếp cập nhật**: bếp chuyển từng món `preparing → ready → served`; màn khách của phiên tương ứng nhận sự kiện SSE trong < 2s.
- **AC6 Checkout từng phiên**: checkout `1-A` → QR `1-A` chết (401), `1-B` vẫn đặt món được; đơn `1-A` chỉ-đọc.
- **AC7 Settings**: đổi tên quán + logo → màn khách hiển thị tên/logo mới.
- **AC8 Xác nhận đơn**: đơn chỉ vào bếp khi khách bấm xác nhận; đơn nháp tách riêng khỏi đơn đã gửi.
- CI xanh: `bun run lint`, `typecheck`, `build`, `test` pass trên GitHub Actions.

## 4. Thiết kế kỹ thuật

### 4.1 Monorepo (Bun workspaces)

```
apps/
  api/        # ElysiaJS — REST + SSE, port 3000
  web/        # TanStack Start — / (khách), /manage, /kitchen
packages/
  db/         # Drizzle schema + migrate/seed, bun:sqlite
  shared/     # types & validators dùng chung api/web
```

Runtime: **Bun 1.4.4** cho mọi workspace (server, scripts, test). Web build bằng Vite, chạy dev qua Bun.

### 4.2 Mô hình dữ liệu (bản nháp, sẽ chốt ở review thiết kế)

`settings` (khóa đơn: restaurant), `users` (role: manager|server|kitchen, password hash), `tables` (bàn vật lý), `service_sessions` (code `1-A`, FK table, status, opened_by, checked_out_at), `qr_tokens` (session_id, token hash, expires_at, revoked), `menu_categories`, `menu_items` (giá, nhóm, ảnh, available), `orders` (session_id, status draft|confirmed|in_kitchen|closed, placed_by guest|staff), `order_items` (item, qty, note, kitchen_status), `events` (bảng outbox cho SSE reconnect).

### 4.3 Auth & quyền

- Nhân viên: username/password (bcrypt), cookie session có chữ ký (SESSION_SECRET).
- Khách: token QR trong URL `/t/<token>`, token là tham chiếu phiên, có TTL + revoke, lưu hash không lưu raw.
- Quyền U1 tĩnh theo role: `manager` (mọi thứ), `server` (`order_on_behalf`), `kitchen` (cập nhật trạng thái). Phân quyền động để backlog.

### 4.4 SSE

Endpoint `GET /events` (nhân viên, cookie) và `GET /t/<token>/events` (khách). Server giữ ring buffer 200 sự kiện có số thứ tự; client gửi `Last-Event-ID` khi reconnect. Trong U1 chạy **đơn tiến trình** (một máy), không cần adapter nhiều node.

### 4.5 AI (ADK)

Chỉ tạo `packages/agent/` placeholder + design note: agent tư vấn chạy Google ADK (Python) như side-service, giao tiếp qua HTTP; không dùng trong U1. Lý do: giữ demo U1 không phụ thuộc API key.

## 5. Thứ tự thực hiện (mỗi mốc là một điểm review)

1. **M0 Nền repo** (làm ngay, song song): workspaces, db package + schema, Elysia bootstrap, TanStack Start bootstrap, seed 2 users + menu mẫu, CI. ✅ đang thực hiện
2. **M1 Phiên & QR**: mở/đóng phiên, sinh token, trang menu khách đọc token.
3. **M2 Đặt món & giỏ hàng**: giỏ, xác nhận đơn, API đơn.
4. **M3 Phục vụ đặt hộ + bếp**: role server, màn bếp, cập nhật trạng thái.
5. **M4 SSE realtime**.
6. **M5 Checkout + settings quán (tên/logo)** + E2E AC1–AC8 + docs chạy local.
7. **Review nghiệm thu U1** → chốt backlog U2.

## 6. Giả định cần bạn xác nhận

1. Runtime Bun 1.4.4 duy nhất; SQLite file tại `data/app.db` (env `DATABASE_PATH`); không Docker trong U1.
2. Mạng HTTP nội bộ (không HTTPS) — token QR vì vậy chỉ nên dùng trong LAN demo.
3. TTL QR 4h mặc định, quản lý hủy tay được.
4. Một bàn vật lý tối đa 2-4 phiên (A/B/C/D); code phiên do quản lý nhập.
5. Đơn "đã gửi bếp" không sửa từng món; khách chỉ hủy cả đơn khi bếp chưa nhận (hoặc yêu cầu nhân viên).
6. Món hết `available` vẫn hiện trong U1 nhưng không đặt được (kho thật là backlog).
7. Ngôn ngữ UI U1: tiếng Việt, field tên món có sẵn dữ liệu mẫu.
8. ADK agent là service Python riêng, không nằm trong monorepo TS.

## 7. Backlog có thứ tự (sau U1)

1. **U2 — Kho & nguyên liệu**: món giới hạn số lượng, công thức nguyên liệu, alert tồn kho.
2. **U3 — Đặt chỗ & tài khoản khách**: basic auth + SSO, đặt trước, mapping thiết bị-bàn.
3. **U4 — Thiết bị tại quán**: đăng nhập thiết bị, mapping bàn theo ca.
4. **U5 — Cấu hình quán nâng cao**: ngôn ngữ, quảng cáo idle, phân quyền động.
5. **U6 — AI tư vấn (ADK)**: agent gợi ý món, đặt hộ có confirm.
