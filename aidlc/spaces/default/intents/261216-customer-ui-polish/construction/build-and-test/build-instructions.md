# Build Instructions: customer-ui-polish

## Dependencies

`bun install` (workspaces Bun + Turborepo). Không thêm thư viện mới trong công việc này.

## Environment

Khoá API đọc từ `.env` (không commit giá trị thật; chỉ `.env.example`). Build web không cần khoá.

## Build and verify commands

```
bun run verify
```

Chạy lần lượt: `biome check .` (lint + format), `tsc --noEmit` (strict), `bun test` toàn bộ, `bun run build:web` (Vite), `scan-secrets`. Đây là cổng cục bộ của team trước mỗi commit vào `claude`.

Lệnh test riêng cho công việc này:

```
bun test packages/ui/test/field.test.tsx apps/web/test/u4-ui.test.tsx apps/web/test/u7-ui.test.tsx apps/web/test/guest-header.test.tsx
```

## Build verification

Thành công khi `bun run verify` thoát với mã 0 và `apps/web/dist` được tạo lại.

## Troubleshooting

- Biome báo `noAutofocus` ở `Dialog`: đã có `biome-ignore` kèm lý do; không xoá.
- `data/app.db-shm` và `apps/web/.turbo/turbo-build.log` đổi sau mỗi build: file có sẵn của người làm, không commit nếu không cần.
