<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — NFR1 ở U1 chỉ là kịch bản lát cắt (không có đặt hộ); kịch bản đầy đủ của NFR1 được đo lại ở U5 và U6.
- 2026-12-08T00:00:00Z — NFR9–NFR11 và NFR13 không có tệp riêng; ghi trong `tech-stack-decisions.md` ở mục ràng buộc thiết bị, giao diện, tiền và thời gian.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Thêm NFR2.2 (API ≤ 300 ms p95) và NFR6.5 (giới hạn đăng nhập) theo Q2 A và Q1 A; inception không có hai mục này.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — `synchronous=FULL` (Q4 B) đổi một chút tốc độ ghi lấy việc không mất giao dịch đã commit; ở quy mô NFR8 vẫn trong NFR2.2.
- 2026-12-08T00:00:00Z — Bộ đếm đăng nhập trong bộ nhớ (Q1 A): khởi động lại thì mất, chấp nhận được cho demo.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
