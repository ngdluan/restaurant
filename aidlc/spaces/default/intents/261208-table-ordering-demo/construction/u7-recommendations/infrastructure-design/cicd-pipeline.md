# Quy trình build và phát hành — U7 `u7-recommendations`

Nguồn: Deployment và Testing Posture trong team.md; tài liệu NFR Design U7; quy trình của U1–U5.

Không có CI và không deploy tự động. Cổng `bun run verify` (lint, type-check, test, build, `scan-secrets`) trước mỗi commit vào `claude`, phát hành bằng `bun run demo`. Lệnh `verify` không đổi.

## Điểm U7 thêm

| Bước | Thay đổi của U7 | Gate |
|---|---|---|
| Cài đặt | Không thêm dependency; `bun.lock` không đổi | `bun install` sạch |
| Lint và type-check | Áp dụng cho `recommendations/`, hai hàm của Ordering, hai route, schema hợp đồng, `lib/recommendations.ts` và ba thành phần web | Không có lỗi |
| Test | Tính Most Ordered (30 ngày, Cancelled, hòa, Sold out, Hidden, bộ nhớ đệm với `Clock` giả); co-occurrence (một đơn nhiều món giỏ, ngưỡng 2, dự phòng Best Pick, món trong giỏ bị loại); ma trận vai trò (Kitchen 403); kiểm phiên (phiên khác 403, phiên đóng rỗng); công tắc tắt; lỗi giả lập; kiểm khóa phản hồi; test render C1 và C3 (lỗi và rỗng thì ẩn, Add thêm vào giỏ, hủy yêu cầu cũ) | `bun test` trong `verify` |
| Migration | Không có (mặc định); nếu thêm chỉ mục theo NFR8.18 thì `db:migrate` chạy hai lần không đổi | NFR14.25 |
| `scan-secrets` | Không đổi; `RECOMMENDATIONS_ENABLED` là biến công khai | Không có bí mật (NFR7.8) |
| Đo hiệu năng | Chạy `latency-report` trên log `load-demo` có dữ liệu 45 ngày: hai route ≤ 150 ms và route U1–U5 không xấu đi | NFR2.29, NFR2.34 |
| Phát hành | `git pull`, `bun install`, `bun run db:migrate`, khởi động lại `bun run demo`; thêm `RECOMMENDATIONS_ENABLED` vào `.env` nếu muốn tắt | Thủ công, như U1–U5 |

Không có mục tiêu phủ tối thiểu theo team.md.
