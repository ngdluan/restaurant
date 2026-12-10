# Thành phần logic — U1 `u1-walking-skeleton`

Nguồn:
- danh mục khối và ApiLayer trong `components.md`;
- sáu tệp ở `nfr-requirements/`;
- luồng trong `functional-spec.md`;
- C1–C15 trong `contract-summary.md`.

## Danh mục thành phần chạy

| Thành phần | Ở đâu | Mẫu NFR áp dụng | Miền lỗi |
|---|---|---|---|
| Tiến trình máy chủ (`apps/server`) | Một tiến trình Bun trên máy người làm | Mọi mẫu dưới đây | Dừng thì toàn bộ demo dừng; client hiện "Reconnecting...", tự nối lại khi tiến trình chạy lại |
| ApiLayer (Elysia) | Trong tiến trình | Chuỗi bảo mật 7 bước, idempotency, transaction ngoài cùng, log yêu cầu | Lỗi một yêu cầu không ảnh hưởng yêu cầu khác |
| Khối nghiệp vụ của U1: StaffAccess, ShopProfile, FloorPlan, MenuCatalog (đọc), TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, DemoSetup | Trong tiến trình, mỗi khối một thư mục trong `packages/` | Kiểm vai trò × trạng thái, kiểm phiên mở trong transaction | Lỗi một khối làm rollback transaction của yêu cầu đó |
| Realtime (bus + SSE) | Trong tiến trình | Phát sau commit, `epoch` + `seq`, heartbeat, đóng luồng khi checkout | Mất luồng chỉ ảnh hưởng một thiết bị; snapshot khôi phục |
| SQLite (`data/app.db`) | File trên đĩa | WAL + FULL, một kết nối, `BEGIN IMMEDIATE`, sao lưu trước migration | Hỏng file thì khôi phục từ `backups/` |
| Giới hạn đăng nhập | Bộ nhớ của tiến trình | Map có giới hạn, dọn mỗi phút | Khởi động lại thì xóa; chấp nhận |
| Web (`apps/web`, TanStack Start) | Trình duyệt; gói build do máy chủ phục vụ | Không chứa bí mật; client SSE với nối lại | Lỗi một tab không ảnh hưởng tab khác |
| Cloudflare tunnel | Tiến trình `cloudflared` trên cùng máy | HTTPS cho cookie `Secure`; heartbeat giữ kết nối | Rớt tunnel thì điện thoại mất kết nối; client nối lại khi tunnel lên. Trong lúc đó chỉ máy tính chạy máy chủ dùng được, qua `http://localhost` (có trong `ALLOWED_ORIGINS`); điện thoại qua LAN http không nhận cookie `Secure` |
| Script vận hành | `scripts/` | `db:migrate` có sao lưu, `scan-secrets`, `latency-report`, `load-demo`, `seed`, `reset-password` | Chạy tay, không ảnh hưởng tiến trình đang chạy (trừ migration: phải dừng tiến trình trước) |

## Tài nguyên dùng chung

- **File SQLite:** mọi khối dùng chung một kết nối. Ranh giới bảng theo `components.md` được giữ bằng quy ước: mỗi khối chỉ import schema Drizzle của chính nó; Biome cấm import chéo.
- **Bus sự kiện:** do Realtime giữ. Khối khác chỉ đăng ký sự kiện vào `tx`.
- **Cấu hình:** `config.ts` đọc `.env` một lần khi khởi động; chỉ `apps/server` dùng.

## Phạm vi ảnh hưởng

| Sự cố | Ai bị ảnh hưởng | Khôi phục |
|---|---|---|
| Tiến trình dừng | Mọi người dùng | Khởi động lại; dữ liệu đã commit còn nguyên (NFR14.1); client đổi `epoch` và tải lại |
| Một transaction lỗi | Một yêu cầu | Rollback; client gửi lại cùng khóa |
| Một luồng SSE đứt | Một thiết bị | Nối lại và lấy snapshot (NFR3.1) |
| Tunnel rớt | Điện thoại khách và phục vụ, các máy khác | Khởi động lại `cloudflared`; chỉ máy chạy máy chủ dùng được qua `localhost` |
| Migration lỗi | Mọi người dùng | Khôi phục bản sao trong `backups/` |

## Ràng buộc giao diện, thiết bị, tiền và thời gian

| ID | Thiết kế |
|---|---|
| NFR9.1 | Nút và hàng chạm được trên C1–C3 và màn phục vụ dùng kích thước `h-11` (44 px) trở lên của shadcn/ui. Luồng C1 → C3 chỉ có một nút chính mỗi màn: "Start ordering", "Add", "Send order". |
| NFR10.1 | Mỗi màn có `<h1>`, `<main>` và `<nav>` khi có điều hướng. Thành phần shadcn/ui (dựa trên Radix) giữ điều hướng bàn phím. Trạng thái món luôn có nhãn chữ ("New", "Cooking", "Ready", "Served", "Cancelled") bên cạnh màu. |
| NFR11.1 | Mã giao diện không dùng API ngoài Safari iOS 17 và Chrome Android 13 (`EventSource`, `fetch`, `crypto.randomUUID` đều có). Kịch bản NFR1.1 chạy tay trên một iPhone và một Android ở Build and Test. |
| NFR13.1 | Module `money.ts` chỉ nhận và trả số nguyên VND; tổng tính bằng phép cộng số nguyên. Module `clock.ts` lưu `Date` UTC và có `vnDayStart(now)` tính 00:00 UTC+7 cho bảng bếp; hiển thị dùng `Intl.DateTimeFormat` với `timeZone: "Asia/Ho_Chi_Minh"`. |
