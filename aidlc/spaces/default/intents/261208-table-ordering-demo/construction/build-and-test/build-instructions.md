# Hướng dẫn build — table-ordering-demo (toàn bộ 8 Unit)

Nguồn: `package.json` ở gốc repo, `construction/u*/code-generation/code-summary.md`, `team.md` (mục Code Style và Testing Posture). Mọi lệnh chạy từ gốc repo. Không có CI nào chạy các lệnh này (CI Pipeline là stage sau trong kế hoạch).

## 1. Điều kiện tiên quyết

| Mục | Giá trị |
|---|---|
| Runtime | Bun `1.4.4` (`packageManager` trong `package.json`) |
| Công cụ build | Turbo `2.11.x` (`turbo run typecheck`, `turbo run build`), Biome `2.6.10`, TypeScript `strict` |
| Workspace | `apps/server`, `apps/web`, `packages/{contracts,core,db,ui}`, `scripts` |
| Dịch vụ ngoài khi build/test | Không. Test dùng SQLite trong bộ nhớ hoặc file tạm, `FakeClock`, `FakeProvider` (AI giả). Không cần mạng, không cần khoá API |

## 2. Cài thư viện

```bash
bun install
```

## 3. Thiết lập môi trường

- Build và test không cần `.env`: `test/setup.ts` đặt biến môi trường giả (`SEED_STAFF_PASSWORD=test-only-password`). Không đọc, không in `.env` thật.
- Để chạy demo thật: `cp .env.example .env`, điền `SEED_STAFF_PASSWORD`, `ALLOWED_ORIGINS`, `PUBLIC_BASE_URL`, `TUNNEL_NAME` (nếu dùng tunnel). Khoá AI (DeepSeek, Google AI Studio) để trống thì trợ lý AI trả "unavailable". `.env` đã nằm trong `.gitignore`; chỉ commit `.env.example` (project.md, Mandated).
- Biến công khai nằm trong `scripts/public-env.txt`; `scan-secrets` kiểm bản build web không chứa giá trị bí mật.
- `VITE_ASSISTANT_ENABLED` được đọc lúc `bun run build` (đặt `false` thì bản build ẩn nút "Ask AI").

## 4. Lệnh build

| Bước | Lệnh | Việc làm |
|---|---|---|
| Lint + format | `bun run lint` (= `biome check .`) | Biome, cấu hình `biome.json` |
| Type-check | `bun run typecheck` (= `turbo run typecheck`) | `tsc --noEmit -p .` cho 6 gói (`@app/db`, `@app/contracts`, `@app/core`, `@app/server`, `@app/web`, `@app/ui`) |
| Test | `bun run test` | `bun test` trên `packages/*/test apps/*/test scripts/test` (xem `integration-test-instructions.md`) |
| Build | `bun run build` (= `turbo run build`) | Build `apps/web` (TanStack Start/Vite: `dist/client`, `dist/server`) |
| Quét bí mật | `bun scripts/scan-secrets.ts` | Quét bản build và file đang staged tìm giá trị bí mật của `.env` |
| Cổng đầy đủ | `bun run verify` | Chạy lần lượt lint, typecheck, test, build, scan-secrets (`&&`). Đây là lệnh kiểm chứng Construction (`verification-command.txt`) và là "cổng local trước mỗi commit vào `claude`" của team.md |

## 5. Kiểm chứng build

Một lần `bun run verify` thành công in ra, theo thứ tự: `biome check .` không lỗi; sáu dòng `tsc --noEmit` không lỗi; `N pass / 0 fail`; các dòng `@app/web:build: dist/client/assets/...` và `dist/server/assets/...`; cuối cùng `scan-secrets: ok (0 secret values checked)`. Mã thoát 0.

Kết quả lần chạy của stage này: xem `test-results.md` (exit 0, 967 pass, 0 fail, 123 file).

Không phải hạ tầng dưới dạng mã (IaC): repo không có Terraform/CDK/CloudFormation nên không có bước `fmt`/`validate`/`synth`/`plan`.

## 6. Cách chạy demo (không thuộc cổng verify)

```bash
bun install
cp .env.example .env     # điền giá trị; không commit .env
bun run seed             # thêm -- --sample-orders để có dữ liệu mẫu (chỉ dữ liệu thử)
bun run demo             # kiểm .env, migrate có sao lưu SQLite, build web nếu thiếu, cloudflared nếu có TUNNEL_NAME, chạy máy chủ
```

Migration: `bun run db:migrate` (sao lưu `VACUUM INTO` trước khi áp). Quay lui: checkout commit trước của `claude` và khôi phục bản sao lưu SQLite (cùng `data/uploads/`).

## 7. Xử lý sự cố build thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| `biome check` in cảnh báo `DEPRECATED ... recommended` | Cấu hình `biome.json` dùng trường `linter.rules.recommended` đã bị đánh dấu lỗi thời | Chỉ là cảnh báo, exit vẫn 0. Chạy `biome migrate` khi nâng Biome lên bản chính kế tiếp (không làm trong stage này) |
| `tsc` báo thiếu kiểu của gói workspace | Chưa `bun install` hoặc chưa build gói phụ thuộc | `bun install`, rồi `bun run typecheck` |
| Máy chủ từ chối chạy: "còn migration chưa áp" hoặc tên bàn trùng | Cơ sở dữ liệu cũ chưa migrate | Dừng máy chủ, sao lưu `data/`, `bun run db:migrate` (dừng sớm nếu trùng tên bàn; sửa tên rồi chạy lại) |
| `scan-secrets` thất bại | Giá trị bí mật nằm trong bản build hoặc `.env` bị stage | Bỏ giá trị khỏi mã/bản build; `git restore --staged .env`; không in giá trị |
| `bun test` chậm hoặc treo ở test thời gian | Test dùng đồng hồ thật thay `FakeClock` | Đặt thời gian chờ mỗi test 10 giây trong `bunfig.toml`; kiểm test mới có dùng `FakeClock` |
| Build web thiếu `dist/` khi `bun run demo` | Chưa build | `bun run build` |
