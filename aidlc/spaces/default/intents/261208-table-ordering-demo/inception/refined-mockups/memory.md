<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T13:10:00Z — Q2 "theo theme của system" được hiểu là sáng/tối theo `prefers-color-scheme` trên mọi màn, kể cả bảng bếp; theme theo quán/sự kiện ghi đề xuất BL-12.
- 2026-12-08T13:10:00Z — Q3 "A + C": nút trên từng món, nút "All →" và kéo thả chỉ một bước tới cột kế tiếp; lùi trạng thái chỉ qua menu, không kéo lùi.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T13:10:00Z — thêm màn C7 (Invite) và nút xóa dòng giỏ, không có trong wireframe; đổi nút "Regenerate QR" thành "New QR" cho khớp FR3.5 (mã cũ chưa dùng vẫn còn hiệu lực).
- 2026-12-08T13:10:00Z — lỗi trên thẻ bếp tự ẩn sau 5 giây, khác quy tắc chung Q7, vì thẻ đã về trạng thái đúng.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T13:10:00Z — không xếp hàng thao tác khi ngoại tuyến; báo lỗi tại chỗ để bấm lại, đơn giản hơn và tránh gửi trùng (NFR4).
- 2026-12-08T13:10:00Z — dùng cùng màu chính cho cả hai theme, chỉ cảnh báo tương phản ở M8 thay vì tự đổi sắc độ.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T13:10:00Z — BL-12 (theme quán/sự kiện) và BL-13 (định dạng tiền) cần được Delivery Planning ghi vào backlog.
