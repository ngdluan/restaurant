# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts (`loadConfig`), scripts/db-migrate.ts
- scripts/db-migrate.ts -> @app/db (`openDatabase`, `pendingMigrations`, `ensureNameKeys`, `findDuplicateNames`), apps/server/src/api/logger.ts, scripts/lib/env.ts
- Thứ tự build/chạy: apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy (phụ thuộc thời gian chạy, không khai báo trong package.json). Turbo `build` `dependsOn: ["^build"]`, nhưng chỉ apps/web có `build`, nên migrate không nằm trong đồ thị.
- Bảng bếp (web): components/kitchen -> `@app/contracts`, `@app/ui`, `lib/api.ts`, `realtime/merge.ts`, `components/orders-view.tsx`.
- Bảng bếp (server): route bếp -> `core.kitchen.*`; SSE -> `core.tableSessions.canSubscribe` -> `CHANNEL_ROLES`.

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4 (cả server và db), @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, qrcode 1.5.4, @dnd-kit/core 6.3.1.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11 (gốc và packages/db), vite 8.4.2, @vitejs/plugin-react 6.3.1, @tailwindcss/vite / tailwindcss 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Dự kiến (intent `kitchen-card-icons`)
`lucide-react` (apps/web, runtime) chưa được khai báo; thẻ món bếp (`KitchenItemCard`) sẽ phụ thuộc vào nó. `ItemMenu` (W1) dùng chung `itemMenuFor` với K1.

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel (cloudflared). Khoá lấy từ môi trường, không commit. Chưa kiểm tra advisory bảo mật (không chạy công cụ).
