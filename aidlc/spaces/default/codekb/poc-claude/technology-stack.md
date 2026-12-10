# Technology Stack

| Lớp | Công nghệ | Phiên bản |
|---|---|---|
| Runtime / package manager | Bun (`packageManager: bun@1.4.4`) | 1.4.4 |
| Ngôn ngữ | TypeScript (strict) | 7.0.2 |
| Server | Elysia | 1.4.32 |
| ORM / DB | drizzle-orm, drizzle-kit; SQLite (`bun:sqlite`, WAL) | 0.45.4 / 0.31.11 |
| Schema | @sinclair/typebox | 0.34.52 |
| AI | @google/adk (DeepSeek, Google AI Studio) | 2.5.0 |
| Web | React 19.3.1, TanStack Router 1.171.0 / Start 1.170.1, Vite 8.4.2, Tailwind 4.3.5, @dnd-kit/core 6.3.1 | |
| QR | qrcode | 1.5.4 |
| Monorepo | Bun workspaces, Turborepo (`build` outputs `dist/**`) | 2.11.14 |
| Lint/format | Biome | 2.6.10 |
| Test | `bun test` (bunfig.toml: timeout 10 s, preload test/setup.ts) | |
| Tunnel | cloudflared (named tunnel, ngoài repo) | |

## Công cụ chạy / build / migrate
- Chạy server: `bun --env-file=.env run apps/server/src/main.ts` (root `dev`); Bun có `--hot` và `--watch` nhưng chưa được dùng.
- Build web: `bun --bun vite build` qua `turbo run build`; dev web: `bun --bun vite dev`.
- Migration: drizzle-kit chỉ sinh SQL (`db:generate`, thư mục `packages/db/drizzle`); áp bằng code `database.migrate()` trong scripts/db-migrate.ts.
- Không có Dockerfile, Procfile, CI; bunfig.toml chỉ có mục `[test]`.

## Cấu hình qua `.env` (xem .env.example)
PORT (3000), DATABASE_PATH (`data/app.db`), UPLOADS_DIR (`data/uploads`), PUBLIC_BASE_URL, ALLOWED_ORIGINS (bắt buộc), TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED (đọc lúc build web), DEEPSEEK_MODEL, GOOGLE_MODEL, hai khoá bí mật AI và SEED_STAFF_PASSWORD. `.env` được nạp bởi `--env-file=.env` (root `dev`) hoặc tự động từ cwd; scripts chạy từ gốc repo.

Icon: chưa có thư viện icon trong apps/web/package.json (không có `lucide-react`, cũng không có trong node_modules); icon hiện là SVG tự viết. Intent `kitchen-card-icons` cần thêm `lucide-react` (chưa chọn phiên bản).

Bảng bếp: kéo thả bằng @dnd-kit/core; kiểu theo class Tailwind; trạng thái bằng `useReducer`/`useState`. Ảnh món phục vụ tĩnh qua `GET /uploads/:file`.
