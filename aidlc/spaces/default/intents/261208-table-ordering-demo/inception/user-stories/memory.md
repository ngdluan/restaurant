<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — chia story theo luồng ca phục vụ (Q1 A) thành 9 nhóm, cỡ vừa (Q2 B) được 26 story; đánh dấu Skeleton cho các story nằm trên lát cắt đầu-cuối tối thiểu của requirements.
- 2026-12-08T00:00:00Z — NFR được đưa vào tiêu chí chấp nhận của story liên quan (Q3 A); NFR15 (chất lượng mã/kiểm tra local) và NFR16 (thứ tự spike/rủi ro) là việc kỹ thuật nên ghi Deferred tới code-generation và delivery-planning.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — NFR13 không gắn vào story nào mà hoãn sang functional-design, vì nó là ràng buộc thiết kế dữ liệu chứ không phải hành vi người dùng thấy được.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — giữ 26 story (hơi vượt khoảng 20–25 của Q2) để mỗi story vẫn kiểm thử độc lập được, thay vì gộp các luồng QR và checkout vào một story lớn.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — các rủi ro Minor R-11, R-12, R-13 đã được chấp nhận ở requirements vẫn mở; story US2.2/US2.3 dùng thông điệp QR theo FR3.9.
