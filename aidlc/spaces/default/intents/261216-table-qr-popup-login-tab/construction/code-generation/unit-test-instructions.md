# Unit Test Instructions

Chạy từ gốc repo:

- `bun test apps/server/test/short-code.test.ts` — FR1.3, FR2.1-FR2.5, NFR1 (định dạng mã, tra mã ngắn không phân biệt hoa thường, dùng một lần, 429 khi vượt giới hạn).
- `bun test apps/web/test/home-invite.test.tsx` — FR1.3, FR1.4, FR2.4 (nội dung popup, mã hết hạn, làm sạch mã nhập).
- Toàn bộ cổng kiểm tra: `bun run lint`, `bun run typecheck`, `bun run test`.
