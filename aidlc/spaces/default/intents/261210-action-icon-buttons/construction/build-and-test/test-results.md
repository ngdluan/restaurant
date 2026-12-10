# Test Results

## Build

- `bun run build:web`: thành công (`✓ built in 144ms`, `Tasks: 1 successful`).

## Lint và type-check

- `bun run lint` (`biome check .`): `Checked 384 files... No fixes applied`, không có lỗi (1 thông báo info cũ về `biome.json`).
- `bun run typecheck` (turbo, 3 gói `@app/server`, `@app/ui`, `@app/web`): `6 successful, 6 total`, không có lỗi.

## Test

- `bun run test` (toàn bộ dự án): 1103 pass, 0 fail, 14764 expect(), 144 file.
- Phần liên quan: `bun test packages/ui apps/web` cho 315 pass, 0 fail (trước thay đổi: 305 pass; 10 test mới).
- Failed: 0. Skipped: 0 được báo cáo.

## Coverage

- Team không đặt mức phủ tối thiểu; không chạy báo cáo phủ.

## Target Verification Matrix

Xem `build-and-test-summary.md`.

## Ghi chú về cách kiểm chứng

- Giao diện chỉ được kiểm tra bằng render tĩnh (`renderToStaticMarkup`) trong Bun, tức là trong Node, không phải trình duyệt thật. Đây là bằng chứng tích hợp, không phải bằng chứng hành vi trình duyệt.
