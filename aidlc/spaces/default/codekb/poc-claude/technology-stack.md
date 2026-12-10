# Technology Stack

| Lớp | Công nghệ | Phiên bản |
|---|---|---|
| Runtime / package manager | Bun (`packageManager: bun@1.4.4`) | 1.4.4 |
| Ngôn ngữ | TypeScript (strict) | 7.0.2 |
| Server | Elysia | 1.4.32 |
| ORM / DB | drizzle-orm, drizzle-kit; SQLite (`bun:sqlite`, WAL) | 0.45.4 / 0.31.11 |
| Schema | @sinclair/typebox | 0.34.52 |
| AI | @google/adk (DeepSeek, Google AI Studio) | 2.5.0 |
| Xử lý ảnh | `Bun.Image` có sẵn trong Bun (resize, WebP, metadata) | theo Bun 1.4.4 |
| Web | React 19.3.1, TanStack Router 1.171.0 / Start 1.170.1, Vite 8.4.2, Tailwind 4.3.5, @dnd-kit/core 6.3.1 | |
| Drawer | vaul (apps/web/package.json) | ^1.1.2 |
| Carousel | embla-carousel-react (apps/web/package.json) | ^8.6.0 |
| Bảng | @tanstack/react-table (apps/web) | 8.21.3 |
| Icon | lucide-react (apps/web, packages/ui) | 1.89.0 |
| Biến thể UI | class-variance-authority, clsx, tailwind-merge (packages/ui) | 0.7.1 / 2.1.1 / 3.7.3 |
| QR | qrcode | 1.5.4 |
| Monorepo | Bun workspaces, Turborepo | 2.11.14 |
| Lint/format | Biome | 2.6.10 |
| Test | `bun test` (bunfig.toml: timeout 10 s, preload test/setup.ts) | |
| Tunnel | cloudflared (ngoài repo) | |

## UI cho intent `ingredient-category-form`
- Có sẵn mọi thứ cần cho bố cục hai cột: Tailwind 4 (grid, `lg:grid-cols-*`), `Card`, `Field`, `Input`, `Textarea`, `ImagePlus` của lucide-react. Không cần phụ thuộc mới.
- Không i18n: nhãn tiếng Anh cứng trong TSX (team.md: chuỗi giao diện bằng tiếng Anh); không thư viện form, không react-query (`api()` + `useAsync`). Không `components.json`, không Radix.
- Token Tailwind: `primary`, `border`, `muted`, `card`, `background`, `danger`; placeholder ảnh hiện dùng `bg-muted text-slate-500 rounded-lg`, ô viền đứt `border-2 border-dashed border-border`.
- Biome: 2 space, lineWidth 110, double quote, semicolons, `organizeImports`; cấm `dangerouslySetInnerHTML` (test `no-raw-html.test.ts` quét cả `menu-admin-view`, `image-field`, `image-drawer`...); cấm import @app/server, @app/db, @app/core từ web.
- Kiểm thử UI: `renderToStaticMarkup` + `expect(html).toContain(...)`, khoá bằng `data-testid`.
- Nếu thêm cột `title`: migration Drizzle (`bun run db:generate`, áp bằng `db:migrate` có backup SQLite theo team.md).

## Công cụ chạy / build / migrate
- Chạy server: `bun --env-file=.env run apps/server/src/main.ts`; dev hot reload, build áp migration, `start` gốc.
- Build web: `bun --bun vite build` qua turbo; dev web: `bun --bun vite dev`.
- Migration: drizzle-kit sinh SQL (`db:generate`, packages/db/drizzle); áp bằng `database.migrate()` trong scripts/db-migrate.ts (có backup).
- Không có Dockerfile, Procfile, CI.

## Cấu hình `.env` (xem .env.example)
PORT, DATABASE_PATH, UPLOADS_DIR (mặc định `data/uploads`), PUBLIC_BASE_URL, ALLOWED_ORIGINS (bắt buộc), TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED, DEEPSEEK_MODEL, GOOGLE_MODEL, `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`, `PIXABAY_API_KEY`, SEED_STAFF_PASSWORD. Khoá chỉ đọc từ `.env`, chỉ commit `.env.example`.
