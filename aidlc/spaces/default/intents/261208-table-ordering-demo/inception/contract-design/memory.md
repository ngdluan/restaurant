<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — Mọi Unit chạy chung một tiến trình, nên "hợp đồng giữa Unit" được hiểu là giao diện hàm của khối trong `packages/contracts` (C10–C14), cộng HTTP và SSE giữa web và server (C1–C9).
- 2026-12-08T00:00:00Z — Gộp `item.cancelled` vào `item.changed` (status Cancelled) để client chỉ có một đường cập nhật món.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Sau review 01: ApiLayer giữ một bảng kỹ thuật `IdempotencyRecord` (không phải dữ liệu nghiệp vụ) và mở transaction ngoài cùng cho path có khóa; AI có ngoại lệ chờ 35 giây, không tự gửi lại; thêm `x-roles`, Snapshot nhiều kênh, `USERNAME_TAKEN`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — Một tài liệu OpenAPI chung có `x-owner` theo path, thay vì 8 tài liệu riêng: dễ đọc một chỗ, đổi lại phải giữ kỷ luật chỉ thêm trường tùy chọn khi Unit khác mở rộng.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — Heartbeat SSE qua tunnel (S4), ADK + DeepSeek trên Bun (S2, S3), thời hạn giữ khóa idempotency.
