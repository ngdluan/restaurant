# Quy trình build và phát hành — U4 `u4-sessions-cart`

Nguồn: Deployment và Testing Posture trong team.md; tài liệu NFR Design U4; quy trình của U1–U3.

Không có CI và không deploy tự động. Cổng `bun run verify` (lint, type-check, test, build, `scan-secrets`) trước mỗi commit vào `claude`, phát hành bằng `bun run demo`. Lệnh `verify` không đổi.

## Điểm U4 thêm

| Bước | Thay đổi của U4 | Gate |
|---|---|---|
| Lint và type-check | Áp dụng cho mã U4 (`rate-limit.ts`, hàm giỏ và hủy, `mergeItem`) | Không có lỗi |
| Test | Test cho giỏ, gửi đơn trùng và lệch phiên bản, yêu cầu hủy đồng thời, tranh chấp mã mời, trần tốc độ, sau checkout 100% bị từ chối, SSE nối lại không mất không nhân đôi | `bun test` trong `verify` |
| Migration | `bun run db:migrate` thêm bảng `cancel_request`; sao lưu trước | Chạy hai lần liên tiếp không lỗi (NFR14.17) |
| `scan-secrets` | Không đổi | Không có bí mật (NFR7.6) |
| Phát hành | `git pull`, `bun install`, `bun run db:migrate`, khởi động lại `bun run demo` | Thủ công, như U1–U3 |

Không có mục tiêu phủ tối thiểu theo team.md.
