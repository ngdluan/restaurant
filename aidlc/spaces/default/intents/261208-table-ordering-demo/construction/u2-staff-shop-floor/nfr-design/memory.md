<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-09T03:05:00Z — không có file thiết kế riêng cho bộ nhớ đệm, phân vùng hay tự mở rộng; U2 không thêm tải đáng kể (scalability-design.md nói rõ).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-09T03:05:00Z — giới hạn thân: chọn nâng trần Bun lên 4 MB và tự giữ 64 KB cho route thường bằng đọc theo luồng, thay vì để route logo ở 64 KB; đổi lại ApiLayer phải tự đọc thân từng đoạn thay vì request.text().
- 2026-12-09T03:05:00Z — thu hồi SSE: kiểm lại ngay sau commit cộng một truy vấn gộp mỗi nhịp heartbeat, thay vì truy vấn theo từng kết nối.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-09T03:05:00Z — Elysia có cho đọc luồng request.body trước khi parse không, hay cần chặn ở lớp fetch của Bun.serve? Code Generation kiểm lại; readLimited được thiết kế ở lớp ApiLayer trước Elysia.
