# Quy trình build và phát hành — U5 `u5-kitchen-waiter`

Nguồn: Deployment và Testing Posture trong team.md; tài liệu NFR Design U5; quy trình của U1–U4.

Không có CI và không deploy tự động. Cổng `bun run verify` (lint, type-check, test, build, `scan-secrets`) trước mỗi commit vào `claude`, phát hành bằng `bun run demo`. Lệnh `verify` không đổi.

## Điểm U5 thêm

| Bước | Thay đổi của U5 | Gate |
|---|---|---|
| Cài đặt | `bun install` kéo `@dnd-kit/core` (phiên bản ghim, cập nhật `bun.lock`) | Cài sạch, không cảnh báo phụ thuộc |
| Lint và type-check | Áp dụng cho `revert`, `remake`, `decideCancel`, ba route, thành phần K1 và W1 | Không có lỗi |
| Test | Ma trận vai trò; hai đường đua (Approve với rút, Approve với lùi); bất biến cờ; "All →" từng phần; sau checkout; `board` với Take away; mất kết nối và nối lại; test render K1, W1 (kéo thả bằng bàn phím, XSS, `aria-live`) | `bun test` trong `verify` |
| Migration | Không có; `db:migrate` chạy hai lần không đổi | NFR14.21 |
| `scan-secrets` | Không đổi | Không có bí mật (NFR7.7) |
| Đo hiệu năng | Chạy `latency-report` trên log của `load-demo` sau khi thay `transition` và `board` | Không xấu đi (NFR2.28) |
| Phát hành | `git pull`, `bun install`, `bun run db:migrate`, khởi động lại `bun run demo` | Thủ công, như U1–U4 |

Không có mục tiêu phủ tối thiểu theo team.md.
