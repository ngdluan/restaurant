<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T13:45:00Z — Q8 "nv có thể approve hoặc reject" được hiểu là bếp duyệt, theo Q7 ("cần duyệt từ bếp"); người làm xác nhận ở tóm tắt.
- 2026-12-08T13:45:00Z — Q5 "tool có permission" được hiểu là mỗi tool khai báo vai trò được dùng, agent chỉ nạp tool hợp vai trò; không có tool ghi.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T13:45:00Z — ADR-003 đổi FR7.5 và bảng phân quyền (yêu cầu hủy có bếp duyệt, khách cũng gửi được); stories.md (AC5.2.3) và mockup K1/W1/M1/C4 cần cập nhật ở các bước sau.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T13:45:00Z — dùng bộ đếm openSessionCount và cờ everOrdered do khối phía sau cập nhật đồng bộ (ADR-009) thay vì sự kiện, để đồ thị không có vòng lặp.
- 2026-12-08T13:45:00Z — ItemProgress sao chép phần hiển thị của món để KitchenWorkflow không gọi ngược Ordering.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T13:45:00Z — cần spike kiểm chứng Google ADK chạy trên TypeScript/Bun với DeepSeek và Google AI Studio (NFR16) trước khi làm AiAssistant.
- 2026-12-08T13:45:00Z — bus sự kiện trong tiến trình giả định Realtime chạy cùng tiến trình với các khối phát sự kiện; Units Generation cần giữ điều này hoặc thay bus.
