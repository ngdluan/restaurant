<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — Q1 C (hỏi trước khi đổi phiên) không mâu thuẫn FR3.7: FR3.7 nói về nhóm khách mở phiên mới ở phía nhân viên; Q1 nói về một thiết bị chuyển giữa hai phiên đang mở.
- 2026-12-08T00:00:00Z — AC thuộc story có Unit khác trên dòng story map được giao cho Unit đó theo `unit-of-work.md` (U2, U3, U4, U6), dù U1 tạo sẵn lược đồ cho chúng.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Thêm `GuestDevice.leftAt` và `JoinCode.invalidatedAt` so với `components.md`, để thể hiện đổi phiên (Q1) và vô hiệu mã khi phiên đóng.
- 2026-12-08T00:00:00Z — Đổi phiên (Q1) cần thêm vào contract-summary: trường `leaveCurrent` của `POST /join/{code}`, `currentSessionLabel` trong phản hồi `GET /join/{code}`, và mã lỗi mới `SESSION_SWITCH_REQUIRED` trong enum ErrorCode. Code Generation của U1 bổ sung (review-01, Major).
- 2026-12-08T00:00:00Z — Theo contract-summary, sự kiện `item.cancelled` trong `unit-of-work.md` được gộp vào `item.changed` (status = Cancelled); rules theo contract.
- 2026-12-08T00:00:00Z — Checkout ở U1 bị chặn khi còn món chưa Served dùng mã `CHECKOUT_WAIT` có sẵn trong contract.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — Tên món có dấu (Q3 C) buộc U4 làm tìm kiếm không phân biệt dấu.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — Ranh giới U1/U4 về `DISH_UNAVAILABLE`: U1 trả lỗi này khi gửi đơn có món ngừng bán (BR5.1), còn hiển thị Sold out trong giỏ (AC3.3.4) thuộc U4. Functional Design của U4 xác nhận lại.
- 2026-12-08T00:00:00Z — Sửa `requirements.md` và `stories.md` theo ADR-003 trước Functional Design của U4.
