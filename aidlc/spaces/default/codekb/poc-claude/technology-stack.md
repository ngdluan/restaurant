# Technology Stack

| Lớp | Công nghệ | Phiên bản |
|---|---|---|
| Runtime / package manager | Bun | 1.4.4 |
| Ngôn ngữ | TypeScript (strict) | 7.0.2 |
| Server | Elysia | 1.4.32 |
| ORM / DB | drizzle-orm, drizzle-kit; SQLite | 0.45.4 / 0.31.11 |
| Schema | @sinclair/typebox | 0.34.52 |
| AI | @google/adk (DeepSeek, Google AI Studio) | 2.5.0 |
| Web | React 19.3.1, TanStack Router 1.171.0 / Start 1.170.1, Vite 8.4.2, Tailwind 4.3.5, @dnd-kit/core 6.3.1 | |
| QR | qrcode | 1.5.4 |
| Monorepo | Bun workspaces, Turborepo | 2.11.14 |
| Lint/format | Biome | 2.6.10 |
| Test | `bun test` | |
| Tunnel | cloudflared (named tunnel, ngoài repo) | |

Cấu hình qua `.env` (xem .env.example): PORT, DATABASE_PATH, UPLOADS_DIR, PUBLIC_BASE_URL, ALLOWED_ORIGINS, TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED, DEEPSEEK_MODEL, GOOGLE_MODEL, và hai khoá bí mật AI cùng SEED_STAFF_PASSWORD.

Bảng bếp: kéo thả bằng @dnd-kit/core (PointerSensor, TouchSensor, KeyboardSensor); kiểu theo class Tailwind; trạng thái bằng `useReducer`/`useState`, không có thư viện state ngoài. Ảnh món phục vụ tĩnh qua `GET /uploads/:file` (webp nhiều kích thước).
