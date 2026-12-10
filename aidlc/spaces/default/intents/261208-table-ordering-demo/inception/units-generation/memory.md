<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — Q2 "A dùng turborepo": hiểu là Bun workspaces + Turborepo điều phối build/lint/typecheck/test; vẫn một tiến trình server phục vụ cả web (ADR-011).
- 2026-12-08T00:00:00Z — Cả 8 Unit đặt kind `service`, màn đi cùng Unit thay vì tách Unit `ui`, theo Q1 (lát cắt tính năng).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Sau review 01 (Request Changes): đưa khung hủy và hủy món New vào U1, thêm trang đích khung W1/A1 vào U1, giao mỗi hàm hủy cho một Unit, thêm cạnh U4→U5 và U4→U6, thêm tiêu chí xong và gợi ý Bolt cho U1.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — U1 lớn (XL) để có lát cắt đầu-cuối thật; đổi lại các Unit sau nhỏ và song song được. U4/U5 cùng chạm KitchenWorkflow, giảm va chạm bằng giao diện hủy định sẵn ở U1.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — Sửa `requirements.md`/`stories.md` theo ADR-003 phải xong trước Functional Design của U4, U5.
