# Quy trình build và phát hành — U8 `u8-ai-assistant`

Nguồn: Deployment và Testing Posture trong team.md; tài liệu NFR Design U8; quy trình của U1–U7.

Không có CI và không deploy tự động. Cổng `bun run verify` (lint, type-check, test, build, `scan-secrets`) trước mỗi commit vào `claude`, phát hành bằng `bun run demo`. Lệnh `verify` không đổi và **không bao giờ gọi dịch vụ thật**: test AI dùng `FakeProvider`, và thiết lập test của U8 thay `fetch` toàn cục bằng hàm ném lỗi nếu có gì cố gọi mạng.

## Điểm U8 thêm

| Bước | Thay đổi của U8 | Gate |
|---|---|---|
| Điều kiện tiên quyết | Người làm chạy S2 và S3 với khóa thật, ghi kết quả vào `spikes/RESULTS.md` trước khi viết adapter (NFR16.2) | Bảng spike có đạt hoặc không đạt |
| Cài đặt | Thêm `@google/adk` 2.5.0 vào `apps/server`; `bun.lock` đổi một lần (ghim phiên bản chính xác) | `bun install` sạch; xác nhận peer dependency cần lúc chạy |
| Lint và type-check | Áp dụng cho `ai-assistant/`, `apps/server/src/ai/`, `ai-routes.ts`, schema hợp đồng, `lib/assistant.ts` và các thành phần C5, M5 | Không có lỗi |
| Test | Dựng prompt (đúng một khối menu, không `sessionId`), chuẩn hóa câu hỏi; `validateAnswer` (gợi ý ngoài menu, số lượng, trùng, JSON hỏng, canary); chuỗi dự phòng và hạn giờ bằng thời gian ảo (15/30 giây, hủy thật); hạn mức trượt (20 câu/10 phút, `Clock` giả) và đồng thời (4); ma trận vai trò (nhân viên 403 ở route khách, khách 403 ở ai-fill); kiểm phiên (phiên khác 403, phiên đóng 409); bộ ≥ 12 câu tấn công; không lộ khóa (khóa giả ở `process.env`, quét nhật ký, phản hồi và `dist/client`); không ghi nội dung; không đường ghi giỏ (số dòng không đổi; kiểm import của `ai-assistant/`); công tắc tắt và đặt món đầy đủ; test render C5 (Thinking, thẻ, Confirm & add, lỗi 502 và 429, mic không hỗ trợ), "Fill with AI" giữ ô khi lỗi | `bun test` trong `verify` |
| Migration | Không có; `db:migrate` chạy hai lần không đổi | NFR14.34 |
| `scan-secrets` | Không đổi mã quét; hai khóa mới được coi là bí mật vì không có trong `public-env.txt`; `.env.example` chỉ có tên | Không có bí mật (NFR6.43) |
| Gói giao diện | Kiểm kích thước: gói ban đầu của C1 tăng ≤ 3 KB gzip, `AssistantPanel` tách chunk; test quét `dist/client` không có tên hay giá trị khóa | NFR2.42, NFR6.43 |
| Đo hiệu năng | `latency-report` trên `load-demo`: route U1–U7 không xấu đi khi có 4 `FakeProvider` treo | NFR2.39, NFR2.43 |
| Kiểm tay với nhà cung cấp thật | Danh sách kiểm ở `monitoring-design.md` (không thuộc `verify`, cần khóa của người làm) | Người làm tick trước buổi demo |
| Phát hành | `git pull`, `bun install`, đặt hai khóa trong `.env` (không commit), `bun run db:migrate`, khởi động lại `bun run demo`; `ASSISTANT_ENABLED=false` để tắt | Thủ công, như U1–U7 |

Không có mục tiêu phủ tối thiểu theo team.md. Test ưu tiên các quy tắc có rủi ro: giỏ không đổi dưới tấn công, không lộ khóa, thất bại không lan sang đặt món.
