# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts (`loadConfig`), scripts/db-migrate.ts
- Bảng bếp (web): components/kitchen -> `@app/contracts` (`KitchenTicket`, `OrderItemView`, `Role`, `BOARD_COLUMNS`), `@app/ui` (Button, Card, Badge, StatusBadge, Dialog, Banner), `lib/api.ts`, `realtime/merge.ts` (`regroup`), `components/orders-view.tsx` (`decisionText`).
- Bảng bếp (server): route bếp -> `core.kitchen.*` (packages/core/src/kitchen-workflow); SSE -> `core.tableSessions.canSubscribe` -> `CHANNEL_ROLES` (contracts/roles.ts).

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, qrcode 1.5.4, @dnd-kit/core 6.3.1.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, tailwindcss 4.3.5, @types/bun, @types/react, @types/qrcode.

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel (cloudflared). Khoá lấy từ môi trường, không commit. Chưa kiểm tra advisory bảo mật (không chạy công cụ).
