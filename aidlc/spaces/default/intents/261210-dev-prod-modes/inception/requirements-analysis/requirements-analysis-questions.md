# Câu hỏi làm rõ yêu cầu: chế độ dev (hot reload) và production (build tự migrate)

Bối cảnh: `bun run dev` hiện chỉ chạy server Elysia (`apps/server/src/main.ts`), không có hot reload, còn web được phục vụ từ bản build sẵn `apps/web/dist`. `bun run db:migrate` chỉ chạy tay và từ chối chạy khi server đang chạy. Root chưa có script `start`.

## Q1. [Lập trình viên] Hot reload của `bun run dev` bao phủ phần nào?

Server và web hiện là hai tiến trình tách biệt (web có sẵn `vite dev` riêng, proxy `/api` sang cổng 3000). Câu trả lời quyết định `bun run dev` mở một hay hai cổng.

A. Cả server lẫn web: một lệnh `bun run dev` chạy server với `--watch` (tự restart khi sửa code) và `vite dev` song song; mở web qua cổng của vite (HMR), `/api` proxy sang server.
B. Chỉ server: `bun run dev` chạy server với `--watch`; web vẫn phục vụ từ `apps/web/dist` (sửa web phải build lại).
C. Cả hai, nhưng web vẫn được truy cập qua cổng 3000 của server (server tự proxy sang vite dev).
X. Other (please specify)

[Answer]: A

## Q2. [Lập trình viên] Khi build production, migration chạy ở đâu?

`db:migrate` sao lưu SQLite trước khi áp migration và từ chối chạy khi server đang chạy, nên cần build trong lúc server đã dừng.

A. `bun run build` ở root chạy `db:migrate` trước, rồi mới build web (một lệnh, đúng như bạn mô tả).
B. `bun run build` chỉ build web; migration chạy ngay trước khi server khởi động bằng `bun run start`.
X. Other (please specify)

[Answer]: A

## Q3. [Lập trình viên] `bun run start` ở root nên làm gì?

Hiện chỉ `apps/server` có `start`, chạy không nạp `.env` gốc.

A. Chạy server production từ root, nạp `.env` (`bun --env-file=.env run apps/server/src/main.ts`) và phục vụ web từ `apps/web/dist` đã build.
B. Như A, nhưng báo lỗi rõ ràng và dừng nếu chưa có `apps/web/dist` (chưa chạy build).
X. Other (please specify)

[Answer]: A
