# Technology Stack

| Lớp | Công nghệ | Phiên bản |
|---|---|---|
| Runtime / package manager | Bun (`packageManager: bun@1.4.4`) | 1.4.4 |
| Ngôn ngữ | TypeScript (strict) | 7.0.2 |
| Server | Elysia | 1.4.32 |
| ORM / DB | drizzle-orm, drizzle-kit; SQLite (`bun:sqlite`, WAL) | 0.45.4 / 0.31.11 |
| Schema | @sinclair/typebox | 0.34.52 |
| AI | @google/adk (DeepSeek, Google AI Studio) | 2.5.0 |
| Xử lý ảnh | `Bun.Image` có sẵn trong Bun (resize, WebP, metadata); không cần sharp | theo Bun 1.4.4 |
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

## Phụ thuộc UI cho intent `dish-edit-redesign` (cập nhật ở commit bda241b)
- CÓ: React 19, Tailwind 4, cva + `cn`, lucide-react, @tanstack/react-table, `Bun.Image`, `vaul` (Drawer), `embla-carousel-react`.
- Lúc quét trước (be777b1) hai thư viện cuối còn thiếu; nay đã có trong apps/web/package.json (dòng 17 và 22). Không có `components.json` (shadcn CLI), không Radix, không thư viện form.
- Cấu hình: `PIXABAY_API_KEY` được đọc ở `apps/server/src/ai/index.ts:28` (`env.PIXABAY_API_KEY?.trim() || null`); quy tắc project: khoá chỉ đọc từ `.env`, chỉ commit `.env.example`, không ghi cứng. (Chưa kiểm lại `.env.example` ở lần quét này.)

## Lưu ý kỹ thuật cho intent `category-edit-form`
- Sự kiện React (kể cả `submit`) nổi bọt theo React tree, KHÔNG theo DOM: nội dung render qua `vaul`/React Portal vẫn gửi `onSubmit` lên `<form>` tổ tiên trong cây React. Đây là cơ chế của lỗi form danh mục.
- `Button` của `@app/ui` mặc định `type="button"` (packages/ui/src/components.tsx:43); chỉ nút `type="submit"` tường minh (nút Search ở image-drawer.tsx:291) hoặc Enter trong `<form>` mới kích hoạt submit.

## Công cụ chạy / build / migrate
- Chạy server: `bun --env-file=.env run apps/server/src/main.ts`; dev hot reload, build áp migration, `start` gốc (commit 91becea).
- Build web: `bun --bun vite build` qua turbo; dev web: `bun --bun vite dev`.
- Migration: drizzle-kit sinh SQL (`db:generate`, thư mục packages/db/drizzle); áp bằng `database.migrate()` trong scripts/db-migrate.ts (có backup).
- Không có Dockerfile, Procfile, CI.

## Cấu hình `.env` (xem .env.example)
PORT, DATABASE_PATH, UPLOADS_DIR (mặc định `data/uploads`), PUBLIC_BASE_URL, ALLOWED_ORIGINS (bắt buộc), TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED (lúc build web), DEEPSEEK_MODEL, GOOGLE_MODEL, `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`, `PIXABAY_API_KEY`, SEED_STAFF_PASSWORD.

## UI web
- Tailwind 4 (`@import "tailwindcss"`, `@import "@app/ui/theme.css"`); token `primary`, `border`, `muted`, `card`, `background`, `danger`.
- Bộ thành phần `@app/ui` viết tay; nút icon-only là `IconButton`.
- Không i18n: nhãn tiếng Anh cứng. Không react-query; dữ liệu qua `api()` + `useAsync`.
- Biome: 2 space, lineWidth 110, double quote, semicolons, `organizeImports`; cấm `dangerouslySetInnerHTML`; cấm import @app/server, @app/db, @app/core từ web.
- Kiểm thử UI: `renderToStaticMarkup` + `expect(html).toContain(...)`, khoá bằng `data-testid`.
