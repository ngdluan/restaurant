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
| QR | qrcode (web; vẽ ở trình duyệt, server không sinh ảnh QR) | 1.5.4 |
| Monorepo | Bun workspaces, Turborepo | 2.11.14 |
| Lint/format | Biome | 2.6.10 |
| Test | `bun test` (bunfig.toml: timeout 10 s, preload test/setup.ts) | |
| Tunnel | cloudflared (ngoài repo) | |

## QR, mã mời, đăng nhập và hộp thoại (đã kiểm ở intent `table-qr-popup-login-tab`)
- QR: `QRCode.toDataURL(joinUrl, {width: 256|288, margin: 1})` ở `QrScreen`, `InviteQrDialog`, `InviteScreen`; ảnh là data URL trong `<img>`. Nội dung QR là `joinUrl` do server dựng từ `PUBLIC_BASE_URL` (`joinBaseUrl`, rơi về `http://localhost:<port>`).
- Mã mời: `newToken(16)` (128-bit), lưu SHA-256, TTL 15 phút (`JOIN_CODE_TTL_MS` trong contracts), dùng một lần; không có mã ngắn.
- Đăng nhập: `Bun.password` argon2id, `LoginLimiter`, token phiên 32 byte (chỉ lưu SHA-256), cookie `staff_session` 12 giờ; cookie khách `guest_device`. Form đăng nhập là React state thuần (không thư viện form).
- Hộp thoại: `Dialog` của `@app/ui` là `<dialog open>` cố định theo viewport (`fixed inset-0 z-50`, bóng lan làm nền mờ, khóa cuộn trang qua `body:has(dialog[open])` trong theme.css, Escape -> `onDismiss`), không dùng `showModal()`, không Radix. Có thêm `vaul` (Drawer ảnh) và `Popover`.
- Đếm ngược: `useNow(ms)` (`lib/hooks.ts`) và `formatCountdown` (`@app/ui`).
- Tabs: `components/tabs.tsx` viết tay theo WAI-ARIA; điều khiển (`value`, `onValueChange`), `TabList` đặt trong từng `TabPanel`.

## UI khách và theme (kiểm ở intent `customer-ui-polish`, đã hiện thực ở f28231d)
- Tailwind 4 qua `apps/web/src/styles.css`: `@import "tailwindcss"; @import "@app/ui/theme.css"; @source ../../../packages/ui/src`. Token `@theme`: `background #fffdf9`, `foreground`, `card`, `muted #f3ede6`, `border #ded3c8`, `primary #b4532a`, `danger`, font `Nunito Sans`.
- Màu chủ đạo theo quán: `applyTheme` ghi `ShopProfile.primaryColor` vào `--color-primary`.
- Bố cục khách thuần Tailwind: `GuestHeader` `sticky top-0 z-10`, nav `fixed inset-x-0 bottom-0 z-10`, nội dung `max-w-2xl px-4`; nút `-`/`+` là `Button outline size="icon"`.
- Thông báo: `Banner` (info/warning/error) trong luồng; không có thư viện toast. Thông báo giữa hai màn qua `sessionStorage` (`lib/flash.ts`).
- Tiền: `formatMoney` = `Intl.NumberFormat("en-US")` + " ₫". Không i18n (team.md: chuỗi giao diện tiếng Anh); `<html lang="en">`.

## UI admin (intent `admin-page-layout`, quét trước)
- Thanh công cụ admin dùng thuần Tailwind flex (`QueryTable`: `flex flex-wrap items-center gap-2` kèm `toolbarExtra`; hàng nút Add `flex items-center gap-3` + `ml-auto`); tablist `inline-flex w-fit gap-1 rounded-lg bg-muted p-1`.
- `DataTableSearch` dùng `lucide-react` (`Search`, `X`).
- Biểu mẫu: `Card`, `Field`, `Input`, `<select>` viết tay, `Banner`, `Button` (mặc định `type="button"`). Không thư viện form, không react-query (`api()` + `useAsync`).
- Biome: 2 space, lineWidth 110, double quote, semicolons, `organizeImports`; cấm `dangerouslySetInnerHTML` (test `no-raw-html.test.ts`); web không import @app/server, @app/db, @app/core.
- Kiểm thử UI: `renderToStaticMarkup` + `expect(html).toContain(...)`, khoá bằng `data-testid`; không test tương tác. Mục tiêu chạm tối thiểu `min-h-11` (NFR9.1).

## Xác thực, hồ sơ và lưu trữ
- DB: SQLite qua drizzle; id ULID text, thời điểm ISO 8601 text, boolean integer 0/1. Migration 0000-0007; kế tiếp là 0008 (`bun run db:generate`, áp bằng `db:migrate` có backup `VACUUM INTO`).
- Chưa có thư viện OAuth/OIDC/JWT/gửi email trong repo.
- Ảnh/avatar: `UPLOADS_DIR`, tên do server sinh.
- Test: `bun test`, `test/setup.ts` đặt `ALLOWED_ORIGINS`, `SEED_STAFF_PASSWORD`, xoá khoá AI/Pixabay thật.

## Công cụ chạy / build / migrate
- Chạy server: `bun --env-file=.env run apps/server/src/main.ts`; dev hot reload, build áp migration, `start` gốc.
- Build web: `bun --bun vite build` qua turbo; dev web: `bun --bun vite dev`.
- Migration: drizzle-kit sinh SQL (`db:generate`, packages/db/drizzle); áp bằng `database.migrate()` trong scripts/db-migrate.ts (có backup).
- Không có Dockerfile, Procfile, CI.

## Cấu hình `.env` (xem .env.example)
PORT, DATABASE_PATH, UPLOADS_DIR (mặc định `data/uploads`), PUBLIC_BASE_URL, ALLOWED_ORIGINS (bắt buộc), TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED, DEEPSEEK_MODEL, GOOGLE_MODEL, `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`, `PIXABAY_API_KEY`, SEED_STAFF_PASSWORD. Khoá chỉ đọc từ `.env`, chỉ commit `.env.example`.
