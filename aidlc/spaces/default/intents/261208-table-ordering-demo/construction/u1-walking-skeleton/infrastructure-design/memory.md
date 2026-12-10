<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T00:00:00Z — "Hạ tầng" của bản demo là máy người làm, Cloudflare named tunnel và script vận hành; không có IaC hay tài nguyên cloud.
- 2026-12-08T00:00:00Z — Các NFR thuần ứng dụng (phân quyền, idempotency, giao diện) được đánh N/A trong traceability vì không cần tài nguyên hạ tầng.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T00:00:00Z — Q1 C (quick tunnel trước) được thay bằng Q1.1 A (named tunnel từ Bolt 0), vì tài liệu Cloudflare ghi "Quick Tunnels do not support Server-Sent Events (SSE)" (review-01, Major).
- 2026-12-08T00:00:00Z — Máy chủ chỉ nghe `127.0.0.1`. Kế hoạch thử trong mạng LAN ở Bolt 1–3 (`external-dependency-map.md`) được thay bằng `localhost` trên máy tính rồi named tunnel, vì điện thoại qua LAN http không nhận cookie `Secure`.
- 2026-12-08T00:00:00Z — Thêm biến `PUBLIC_BASE_URL` (nguồn link QR) và `scripts/public-env.txt` (danh sách biến public cho quét bí mật); thêm `logs/` (gitignore, giữ 10 file).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T00:00:00Z — Named tunnel đòi tài khoản Cloudflare và tên miền ngay từ Bolt 0, đổi lại có SSE, URL cố định và mã QR không hỏng khi khởi động lại.
- 2026-12-08T00:00:00Z — Quay lui bằng `git revert` thay vì checkout commit cũ, để HEAD luôn ở nhánh `claude`.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T00:00:00Z — Người làm cần tài khoản Cloudflare và tên miền trước spike S4 (Bolt 0); `external-dependency-map.md` của Delivery Planning ghi mốc này là Bolt 4 và cần cập nhật.
- 2026-12-08T00:00:00Z — Cách Elysia phục vụ bản build TanStack Start trên cùng cổng phụ thuộc kết quả spike S1.
