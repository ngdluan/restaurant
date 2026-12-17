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

## Hộp thoại, Drawer và đơn vị viewport (đã kiểm ở intent `share-popup-fit`; nền 5300d89)
- `Dialog` của `@app/ui` là `<dialog open>` gốc, không phải thư viện: lớp `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] w-[min(28rem,92vw)] overflow-auto ... shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]`; không `showModal()` (không top layer, không `::backdrop`, không bẫy focus); khóa cuộn trang bằng `body:has(dialog[open]) { overflow: hidden }` (theme.css:23); Escape -> `onDismiss`; `id="dialog-title"` cố định.
- Đơn vị `vh` trong Tailwind (`max-h-[90vh]`) là viewport LỚN trên trình duyệt di động (thanh địa chỉ ẩn), lớn hơn vùng nhìn thấy khi thanh còn hiện. Tailwind 4.3.5 có sẵn `dvh` (`max-h-[90dvh]`, `h-dvh`) và `styles.css` đã dùng `min-height: 100dvh`; các chỗ khác dùng `min-h-dvh`. Không phải thêm phụ thuộc.
- `Drawer` (apps/web/src/components/drawer.tsx) dựng trên vaul (`Portal` + `Overlay`), `DrawerContent` `fixed inset-x-0 bottom-0 z-50 max-h-[90vh] flex-col`, không tự cuộn (nội dung con quyết định). Vì có Portal nên không bị nhốt trong ngữ cảnh xếp lớp của tổ tiên (khác `Dialog`).
- Xếp lớp: `sticky`/`fixed` kèm `z-*` tạo stacking context; `Dialog` dựng bên trong `header.sticky.z-10` bị nhốt trong z-10. Các `fixed` khác của khu khách: nav đáy `z-10`, nút giỏ `z-10`, `AssistantFab` `z-20`, `AssistantPanel` `z-30`.
- QR: `QRCode.toDataURL(joinUrl, {width: 256, margin: 1})` ở `InviteQrDialog`; nội dung QR là `joinUrl` do server dựng từ `PUBLIC_BASE_URL` (`joinBaseUrl`, rơi về `http://localhost:<port>`).
- Mã mời: `newToken(16)` (128-bit), lưu SHA-256; mã ngắn `short_code` (unique), TTL 15 phút (`JOIN_CODE_TTL_MS`), dùng một lần; `formatShortCode` hiển thị "ABC 234". Đếm ngược: `useNow(ms)` và `formatCountdown`.
- Dropdown (lần quét trước, shallow): `components/popover.tsx` viết tay (đóng khi click ngoài và Escape, không điều hướng mũi tên); `OverflowMenu` dựng trên `Popover`.
- Biome: 2 space, lineWidth 110, double quote, semicolons, `organizeImports`; cấm `dangerouslySetInnerHTML` (test `no-raw-html.test.ts`); web không import @app/server, @app/db, @app/core. Mục tiêu chạm tối thiểu `min-h-11` (NFR9.1); chuỗi UI tiếng Anh.
- Kiểm thử UI: `renderToStaticMarkup` hoặc gọi hàm thành phần không DOM + `expect(html).toContain(...)`, khoá bằng `data-testid`; không test tương tác, không đo bố cục, không có trình duyệt thật trong test.

## Đăng nhập và hộp thoại (intent `table-qr-popup-login-tab`; shallow)
Đăng nhập: `Bun.password` argon2id, `LoginLimiter`, token phiên 32 byte (chỉ lưu SHA-256), cookie `staff_session` 12 giờ; cookie khách `guest_device`. Form đăng nhập là React state thuần. `Tabs` viết tay theo WAI-ARIA (`components/tabs.tsx`).

## UI khách và theme (`customer-ui-polish`; f28231d; shallow)
Tailwind 4 qua `apps/web/src/styles.css` (`@import "tailwindcss"; @import "@app/ui/theme.css"; @source ../../../packages/ui/src`; `body { min-height: 100dvh; margin: 0 }`); token `@theme`: `background`, `foreground`, `card`, `muted`, `border`, `primary #b4532a`, `danger`, font `Nunito Sans`; màu chủ đạo theo quán qua `applyTheme` (`--color-primary`). Bố cục khách thuần Tailwind: header `sticky top-0 z-10`, nav `fixed inset-x-0 bottom-0 z-10`, nội dung `max-w-2xl px-4`. Thông báo: `Banner`, không toast; thông báo giữa hai màn qua `sessionStorage` (`lib/flash.ts`). Tiền: `formatMoney` `Intl.NumberFormat("en-US")` + " ₫". Không i18n. `__root.tsx` khai báo `viewport` `width=device-width, initial-scale=1` (không `viewport-fit`, không `interactive-widget`).

## UI admin (`admin-page-layout`; shallow)
Thanh công cụ admin thuần Tailwind flex (`QueryTable`, `toolbarExtra`); `DataTableSearch` dùng `lucide-react`; biểu mẫu `Card`, `Field`, `Input`, `<select>`, `Banner`, `Button`; không thư viện form, không react-query (`api()` + `useAsync`).

## Xác thực, hồ sơ và lưu trữ
- DB: SQLite qua drizzle; id ULID text, thời điểm ISO 8601 text, boolean integer 0/1. Migration 0000-0007; kế tiếp là 0008 (`bun run db:generate`, áp bằng `db:migrate` có backup `VACUUM INTO`).
- Chưa có thư viện OAuth/OIDC/JWT/gửi email.
- Ảnh/avatar: `UPLOADS_DIR`, tên do server sinh. Test: `bun test`, `test/setup.ts` đặt `ALLOWED_ORIGINS`, `SEED_STAFF_PASSWORD`, xoá khoá AI/Pixabay thật.

## Công cụ chạy / build / migrate
- Chạy server: `bun --env-file=.env run apps/server/src/main.ts`; dev hot reload, build áp migration, `start` gốc.
- Build web: `bun --bun vite build` qua turbo; dev web: `bun --bun vite dev`.
- Migration: drizzle-kit sinh SQL; áp bằng `database.migrate()` trong scripts/db-migrate.ts (có backup).
- Không có Dockerfile, Procfile, CI.

## Cấu hình `.env` (xem .env.example)
PORT, DATABASE_PATH, UPLOADS_DIR (mặc định `data/uploads`), PUBLIC_BASE_URL, ALLOWED_ORIGINS (bắt buộc), TUNNEL_NAME, LOG_LEVEL, RECOMMENDATIONS_ENABLED, ASSISTANT_ENABLED, VITE_ASSISTANT_ENABLED, DEEPSEEK_MODEL, GOOGLE_MODEL, `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`, `PIXABAY_API_KEY`, SEED_STAFF_PASSWORD. Khoá chỉ đọc từ `.env`, chỉ commit `.env.example`.
