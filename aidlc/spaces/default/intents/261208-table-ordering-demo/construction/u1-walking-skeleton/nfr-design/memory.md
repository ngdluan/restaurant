<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — Trình truy vết chỉ sinh NFRx.y từ các tệp hiệu năng, bảo mật, mở rộng, độ tin cậy; các mục còn lại (NFR7.3, NFR14.4–14.6, NFR15.1, NFR9.1, NFR10.1, NFR11.1, NFR13.1) được thêm tay vào `traceability.json` (review-01).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Thêm biến `ALLOWED_ORIGINS` (danh sách) vào `.env` để kiểm header `Origin` (NFR6.8); `.env.example` cần có tên biến này. Thay cho `PUBLIC_ORIGIN` ở bản đầu (review-01).
- 2026-12-08T00:00:00Z — Thêm route công khai `GET /health` (Q4 A); contract-summary cần thêm route này ở Code Generation.
- 2026-12-08T00:00:00Z — Route SSE trả 409 `SESSION_CLOSED` khi thiết bị khách mở lại luồng sau checkout; contract-summary cần ghi mã này cho route SSE ở Code Generation.
- 2026-12-08T00:00:00Z — `SQLITE_BUSY` trả 500 `INTERNAL` theo phong bì lỗi sẵn có; không thêm mã 503 mới.
- 2026-12-08T00:00:00Z — Cookie `guest_device` có `Max-Age` 24 giờ (thiết kế ban đầu không đặt hạn, review-01).
- 2026-12-08T00:00:00Z — Heartbeat SSE là sự kiện có tên `ping`, không phải dòng chú thích, vì `EventSource` không báo chú thích; AsyncAPI của contract cần thêm sự kiện `ping` ở Code Generation.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — Không cache, không phát lại từ máy chủ (Q2 A): đơn giản và đúng hơn, đổi lại mỗi lần nối lại tốn một lượt snapshot.
- 2026-12-08T00:00:00Z — Token ngẫu nhiên băm SHA-256 thay vì argon2id: token đủ entropy nên không cần thuật toán chậm.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — Giá trị mặc định `idleTimeout` của `Bun.serve` chưa được xác nhận bằng tài liệu (không truy cập được Context7); Code Generation kiểm và đặt rõ.
- 2026-12-08T00:00:00Z — Tham số argon2id mặc định của Bun có đạt NFR2.4 trên máy người làm không; đo ở Build and Test.
