# Quy trình build và phát hành — U6 `u6-checkout-complete`

Nguồn: Deployment và Testing Posture trong team.md; tài liệu NFR Design U6; quy trình của U1–U8.

Không có CI và không deploy tự động. Cổng `bun run verify` (lint, type-check, test, build, `scan-secrets`) trước mỗi commit vào `claude`, phát hành bằng `bun run demo`. Lệnh `verify` không đổi.

## Điểm U6 thêm

| Bước | Thay đổi của U6 | Gate |
|---|---|---|
| Cài đặt | Không thêm dependency; `bun.lock` không đổi | `bun install` sạch |
| Lint và type-check | Áp dụng cho `checkout/`, `applyCheckoutDecisions`, schema hợp đồng, route checkout, `lib/checkout.ts`, thành phần M3 | Không có lỗi |
| Test lõi và server | Tổng và fingerprint; ma trận lựa chọn (không món, toàn Take away, toàn Cancel, trộn, có yêu cầu hủy chờ); thứ tự kiểm tra BR39.2; kiểm quyết định BR40.5; `wait` (422, không đổi gì); `assertCheckoutInvariants` sau mọi tổ hợp; rollback chèn lỗi ở 4 bước; gửi lặp và hai checkout đồng thời; ma trận NFR5.8 gọi mọi route sau checkout; chạy đua NFR5.9 lặp 50 lần; ma trận vai trò; K1 sau Cancel/Take away và món Take away được làm tiếp, không hủy được; SSE `session.closed` | `bun test` trong `verify` |
| Test web | Render M3 hai bước (chọn đủ mới bật Confirm, Wait đổi nút thành "Keep session open" và không gọi máy chủ, tổng cập nhật theo lựa chọn); tự cập nhật khi món Served, bỏ quyết định; `ORDER_CHANGED` giữ quyết định hợp lệ; `CHECKOUT_FAILED` hiện Banner; `reconcileChoices`; C6 sau `session.closed` và sau 409 khi nối lại | `bun test` trong `verify` |
| Kịch bản ca đầy đủ | Test đầu-cuối ca hai phiên 1-A, 1-B lặp 3 lần có một checkout còn món chưa phục vụ, so tổng tính tay (NFR1.2, AC6.1.6); là lệnh kiểm chứng Construction của nhóm cho U6 | `bun test` trong `verify` |
| Migration | Không có; `db:migrate` chạy hai lần không đổi | NFR14.35 |
| `scan-secrets` | Không đổi; U6 không biến môi trường mới | NFR7.13 |
| Đo hiệu năng | `latency-report` trên log `load-demo` có kịch bản checkout: route checkout ≤ 400 ms, preview ≤ 150 ms, route U1–U8 không xấu đi | NFR2.44, NFR2.45, NFR2.49 |
| Phát hành | `git pull`, `bun install`, sao lưu SQLite, `bun run db:migrate` (không thay đổi), khởi động lại `bun run demo`; kiểm tay: mở M1, vào M3 một phiên có món chưa phục vụ, thử Wait rồi Take away và Cancel | Thủ công, như U1–U8 |

Không có mục tiêu phủ tối thiểu theo team.md; ưu tiên test cho quy tắc nghiệp vụ và tiêu chí thành công: sau checkout mọi lần đặt món của phiên bị từ chối 100%.
