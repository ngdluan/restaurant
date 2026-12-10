# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts, scripts/db-migrate.ts
- apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy.

### Đường ảnh và form món (intent `dish-edit-redesign`)
- `dish-form-screen.tsx` -> `lib/admin.ts` (`adminApi`), `lib/ai-fill.ts`, `lib/api.ts`, `lib/hooks.ts`, `dish-form-view.tsx` -> `@app/ui` (`Banner`, `Button`, `Card`, `Field`, `Input`, `Label`, `Textarea`), `@app/contracts` (`discountPct`, `CreateDishBody`).
- `apps/server/src/api/menu-routes.ts` -> `@app/core` `menuCatalog` (`prepareDishImage`, `setDishImage`, `cleanupDishImage`) -> `core/uploads` (`sniffImage`, `writeUploadFiles`, `removeUploadAfterCommit`, `purgeOrphans`) -> `@app/contracts` (`DISH_IMAGE_*`, `UPLOAD_PREFIXES`) và `Bun.Image`.
- `api/uploads.ts` `serveUpload` -> `UPLOAD_PREFIXES`, `UPLOAD_EXTENSIONS`, `DISH_IMAGE_WIDTHS`.
- `apps/server/src/ai/index.ts` -> `DeepSeekProvider`, `GoogleProvider` (@google/adk), khoá từ `process.env`.
- `dish.ingredientIds` (JSON) -> `ingredient.ingredientId` (không có khoá ngoại, không bảng liên kết); `dish.categoryId` -> `category.categoryId`.
- Bảng dữ liệu: `query-table.tsx` -> `data-table.tsx`, `data-table-filters.tsx`, `data-table-search.tsx`, `pagination.tsx`, `lib/data-table-search.ts`; -> `@tanstack/react-table`, `lucide-react`, `@app/ui`.
- `packages/ui/src/components.tsx` -> class-variance-authority, `utils.ts`; mọi `Button` đi qua `buttonVariants`.

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, @tanstack/react-table 8.21.3, qrcode 1.5.4, @dnd-kit/core 6.3.1, lucide-react 1.89.0 (web và ui), class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss/@tailwindcss/vite 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Thiếu / lưu ý cho intent `dish-edit-redesign`
- Cần thêm: `embla-carousel-react`; thư viện Drawer (`vaul` hoặc Radix Dialog); đặt vào apps/web (hoặc packages/ui nếu bọc thành thành phần dùng chung). Chưa kiểm advisory bảo mật.
- Dịch vụ ngoài mới: Pixabay API (khoá `PIXABAY_API_KEY` từ `.env`, gọi từ server để không lộ khoá ra trình duyệt; tải ảnh được chọn về kho hiện tại rồi resize bằng `Bun.Image`).
- Cần migration drizzle mới (bảng liên kết món-nguyên liệu, nhiều ảnh, cột mới cho category/ingredient); migration là bước vận hành có backup (`db-migrate.ts`).

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel; (dự kiến) Pixabay. Khoá từ môi trường, không commit.
