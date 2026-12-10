# Quyết định công nghệ — U1 `u1-walking-skeleton`

Nguồn: stack do người yêu cầu chọn trong mô tả ban đầu; NFR9–NFR11, NFR13 trong `requirements.md`; ràng buộc tiền và thời gian trong `rules.md` và `functional-spec.md`; SSE, OpenAPI và Idempotency trong `contract-summary.md`; Code Style và Testing Posture trong team.md.

Stack đã được người yêu cầu chọn từ đầu. Bảng dưới ghi lý do và cách U1 dùng từng phần. Phương án dự phòng cho các rủi ro tích hợp được quyết định ở spike S1–S4 (NFR16).

| Lớp | Chọn | Lý do và cách dùng ở U1 |
|---|---|---|
| Runtime và workspace | Bun, Bun workspaces, Turborepo | Một runtime cho máy chủ, test và script; Turborepo chạy `verify` cho từng gói |
| Máy chủ API | ElysiaJS | Chạy tự nhiên trên Bun; schema cho đầu vào (NFR6.6); hỗ trợ trả luồng cho SSE |
| Giao diện | TanStack Start + shadcn/ui | Theo stack đã chọn; S1 kiểm chứng chạy trên Bun. shadcn/ui cho mặc định trợ năng (NFR10) |
| Cơ sở dữ liệu | SQLite (`bun:sqlite`) + Drizzle ORM | Một file, dễ sao lưu (NFR14.2); Drizzle cho migration và kiểu TypeScript. WAL + `synchronous=FULL` (NFR14.1) |
| Realtime | SSE | Một chiều từ máy chủ đủ cho U1; qua được Cloudflare tunnel (S4) |
| Băm mật khẩu | `Bun.password` (argon2id) | Có sẵn trong Bun, có salt (NFR6.4) |
| Ngẫu nhiên | `crypto.getRandomValues` | Nguồn an toàn cho mã QR ≥ 128 bit (NFR6.3) |
| Kiểm tra | Biome, `tsc --noEmit` strict, `bun test` | Theo team.md; gộp trong `bun run verify` (NFR15.1) |
| AI | Google ADK, DeepSeek, Google AI Studio | Không dùng ở U1; thuộc U8 |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.1 | Vùng chạm ≥ 44 px trên màn khách (C1–C3) và màn phục vụ. Khách mới quét QR và gửi được món đầu tiên không cần hướng dẫn. | Thử với 2 người chưa từng dùng |
| NFR10.1 | Mỗi màn U1 có tiêu đề, vùng chính và điểm vào bằng bàn phím theo ghi chú A11y; trạng thái món có chữ, không chỉ có màu. | Kiểm bằng bàn phím trên C1, C3, K1, M3 |
| NFR11.1 | Màn khách chạy trên Safari iOS 17+ và Chrome Android 13+; K1, M1–M3 trên Chrome hoặc Edge bản mới. | Chạy kịch bản NFR1.1 trên mỗi loại |
| NFR13.1 | Tiền là số nguyên VND; mọi phép tính tổng dùng số nguyên. Thời điểm lưu UTC, hiển thị và tính "hôm nay" theo UTC+7. | Test tính tổng; test mốc 00:00 giờ Việt Nam |

Các API cụ thể của thư viện (Elysia, Drizzle, `Bun.password`) được tra tài liệu hiện hành khi viết mã ở Code Generation.
