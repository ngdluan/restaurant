# Build instructions

## Cài đặt

```
bun install
```

`lucide-react` 1.89.0 đã nằm trong `apps/web/package.json` và `bun.lock`.

## Môi trường

Cần file `.env` có sẵn của dự án (không đổi trong lần này).

## Build và kiểm tra

Lệnh tổng của dự án (lint, typecheck, test, build web, quét bí mật):

```
bun run verify
```

Từng bước: `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build:web`, `bun scripts/scan-secrets.ts`.

## Xác nhận build

`bun run verify` thoát với mã 0 và web build in ra `dist/server/server.js`.

## Sự cố thường gặp

- Thiếu `lucide-react` khi chạy: chạy lại `bun install`.
- Biome in dòng thông tin "biome migrate" về cấu hình: chỉ là thông báo, không phải lỗi.
