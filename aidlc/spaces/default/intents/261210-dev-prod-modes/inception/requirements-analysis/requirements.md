# Yêu cầu: hai chế độ chạy (dev có hot reload, production tự migrate khi build)

## Sources

- Initial description: người làm muốn `bun run dev` có hot reload; ở production, khi build tự động áp dụng `db:migrate` và chạy bằng `bun run start`.
- Workflow-selected scope: express.
- Trả lời Q1, Q2, Q3 trong `requirements-analysis-questions.md`.
- Bộ tri thức mã nguồn `aidlc/spaces/default/codekb/poc-claude/` (hiện trạng script, migration, cách phục vụ web).

## Phân tích ý định

Hiện `bun run dev` chỉ chạy server Elysia, không có hot reload, và web chỉ được phục vụ từ bản build sẵn `apps/web/dist`. Người làm muốn hai chế độ rõ ràng: **dev** để sửa code thấy thay đổi ngay, và **production** có quy trình build, migrate, start gọn, không phải nhớ chạy `db:migrate` bằng tay.

## Yêu cầu chức năng

### FR1. Chế độ dev có hot reload (Q1: A)

- FR1.1 `bun run dev` ở root khởi động đồng thời server (chạy với `--watch`, tự restart khi code server đổi) và `vite dev` cho web (HMR) bằng một lệnh. Tiêu chí: sửa một file trong `apps/server/src/` làm server khởi động lại, sửa một file trong `apps/web/src/` cập nhật trình duyệt không cần build lại.
- FR1.2 Trong dev, người làm mở web qua cổng của vite; mọi yêu cầu `/api` được proxy sang server. Tiêu chí: mở web qua cổng vite và gọi API thành công.
- FR1.3 Trong dev, các yêu cầu ghi (đặt món, đổi trạng thái) từ origin của vite không bị chặn bởi kiểm tra origin. Tiêu chí: origin của vite dev được chấp nhận ở chế độ dev mà không phải sửa `.env` bằng tay.
- FR1.4 `bun run dev` tiếp tục nạp `.env` ở root như hiện tại. Tiêu chí: biến trong `.env` có hiệu lực ở cả server lẫn web dev.
- FR1.5 Khi server restart vì `--watch`, các client SSE kết nối lại và nạp lại snapshot, không mất hay nhân đôi đơn (xem NFR2).

### FR2. Build production tự áp dụng migration (Q2: A)

- FR2.1 `bun run build` ở root chạy `db:migrate` trước, rồi build web (`apps/web/dist`). Tiêu chí: với DB có migration chưa áp, sau `bun run build` DB đã ở schema mới nhất và `apps/web/dist` tồn tại.
- FR2.2 Giữ nguyên hành vi an toàn của `db:migrate`: sao lưu SQLite khi có migration chờ áp và từ chối chạy khi server đang chạy. Khi bị từ chối, `bun run build` dừng với thông báo rõ ràng và không build web. Tiêu chí: build lúc server đang chạy thất bại với lỗi có thể hành động được.
- FR2.3 Nếu migration thất bại, build dừng với mã thoát khác 0 và không để lại `apps/web/dist` nửa vời được coi là hợp lệ. Tiêu chí: mã thoát khác 0 và lỗi nêu tên migration lỗi.
- FR2.4 `bun run db:migrate` riêng lẻ vẫn dùng được như hiện nay (`bun run demo` và dùng tay không bị phá vỡ).

### FR3. Chạy production bằng `bun run start` (Q3: A)

- FR3.1 Root có script `start` chạy server production, nạp `.env` ở root, và phục vụ web từ `apps/web/dist` đã build. Tiêu chí: sau `bun run build`, `bun run start` phục vụ cả web và API ở một cổng.
- FR3.2 `start` không có hot reload và không chạy migration (migration đã xảy ra ở build). Nếu còn migration chưa áp, server báo lỗi hiện có chỉ dẫn `bun run db:migrate` (hành vi hiện tại giữ nguyên).
- FR3.3 Tài liệu ngắn (README hoặc mục scripts) mô tả hai chế độ: `bun run dev`, và `bun run build` rồi `bun run start`.

## Yêu cầu phi chức năng

- NFR1. Tương thích ngược: các script hiện có (`bun run demo`, `db:migrate`, `verify`, `lint`, `typecheck`, `test`) tiếp tục chạy; `verify` vẫn xanh sau thay đổi.
- NFR2. Độ tin cậy: SSE mất kết nối rồi nối lại (kể cả do server restart ở dev) không làm mất hay nhân đôi đơn; ở dev, restart do `--watch` không để lại tiến trình hay timer treo gây lỗi cổng đã bị chiếm.
- NFR3. Bảo mật: không ghi cứng khoá hay bí mật vào script; mọi bí mật đọc từ `.env` (project rule); không commit `.env` thật.
- NFR4. An toàn dữ liệu: mọi lần migration thật sự áp dụng đều có sao lưu SQLite trước đó (hành vi hiện có của `db:migrate`).
- NFR5. Dễ dùng: mỗi chế độ khởi động bằng đúng một lệnh ở root và cổng mở web được in ra rõ ràng.

## Ràng buộc

- Runtime Bun, monorepo workspaces (`apps/server`, `apps/web`, `packages/*`) và Turbo, như hiện có.
- Không có CI và không có Docker/Procfile; mọi thay đổi nằm trong `package.json` và `scripts/`, cùng cấu hình dev của vite/server.
- `db:migrate` từ chối chạy khi server đang chạy, nên build production phải chạy khi server đã dừng.
- Lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào nhánh `claude`.

## Giả định

- [assumption] Cổng vite dev dùng mặc định của vite; server dev vẫn ở cổng 3000. Lý do: `vite.config.ts` hiện đã proxy `/api` sang `http://127.0.0.1:3000`.
- [assumption] Origin của vite dev được cho phép tự động chỉ ở chế độ dev (không nới `ALLOWED_ORIGINS` ở production). Lý do: bảo mật, chỉ cần cho dev.
- [assumption] Dev dùng `--watch` thay vì `--hot` cho server. Lý do: server tạo signal handler, timer và `Bun.serve` một lần lúc khởi động, `--hot` có nguy cơ nhân đôi chúng; restart đầy đủ an toàn hơn.
- [assumption] `bun run demo` giữ nguyên quy trình riêng của nó.

## Ngoài phạm vi

- Triển khai lên máy chủ, Docker, CI/CD, hay quy trình rollback tự động.
- Hot reload cho `packages/*` ngoài những gì `--watch` và vite đã tự theo dõi qua import.
- Thay đổi schema hay thêm migration mới.
- Chạy migration tự động khi `bun run start` hay khi `bun run dev`.

## Câu hỏi mở

- Cách nhận biết chế độ dev ở server để cho phép origin của vite (biến môi trường hay cờ dòng lệnh): để giai đoạn thiết kế quyết định.
- Cách chạy hai tiến trình song song trong một lệnh (Turbo, script Bun, hay công cụ khác) và gộp log: để giai đoạn thiết kế quyết định.
