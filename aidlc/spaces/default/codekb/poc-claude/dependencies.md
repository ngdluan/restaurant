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
- `dish.ingredientIds` (JSON) -> `ingredient.ingredientId` (không có khoá ngoại, không bảng liên kết, theo lần quét trước); `dish.categoryId` -> `category.categoryId`.
- Bảng dữ liệu: `query-table.tsx` -> `data-table.tsx`, `data-table-filters.tsx`, `data-table-search.tsx`, `pagination.tsx`, `lib/data-table-search.ts`; -> `@tanstack/react-table`, `lucide-react`, `@app/ui`.
- `packages/ui/src/components.tsx` -> class-variance-authority, `utils.ts`; mọi `Button` đi qua `buttonVariants`.

### Đường form danh mục và Drawer ảnh (intent `category-edit-form`)
- `routes/_staff.m4.tsx` -> `components/menu-admin-view.tsx` (props thuần), `lib/admin.ts` (`adminApi`, `fieldErrors`), `lib/api.ts` (`ApiError`, `errorText`), `lib/hooks.ts` (`useAsync`), `lib/image-draft.ts` (`draftFromSingle`, `applySingleImage`), `lib/account-rules.ts` (`FORBIDDEN_TEXT`), `@tanstack/react-router`.
- `menu-admin-view.tsx` -> `image-field.tsx`, `tabs.tsx`, `query-table.tsx`, `overflow-menu.tsx`, `data-table*.tsx`, `@app/ui` (`ACTION_ICONS`, `Dialog`, `IconButton`, `Field`...), `lucide-react`.
- `image-field.tsx` -> `image-drawer.tsx`, `lib/image-draft.ts` (`blobUrls`, `removeImage`).
- `image-drawer.tsx` -> `drawer.tsx` (-> `vaul`), `tabs.tsx`, `lib/admin.ts` (`adminApi.searchPixabay`), `lib/api.ts`, `lib/image-draft.ts`, `@app/contracts` (`PixabayHit`, `PixabaySearchResult`), `@app/ui`.
- Cùng mẫu lồng form: `ingredients-view.tsx` -> `image-field.tsx` (ingredients-view.tsx:209 trong `<form>` dòng 176). Mẫu tách đúng: `dish-form-view.tsx` -> `image-drawer.tsx` (đặt ngoài `<form>`).
- Server: `menu-routes.ts` -> `pixabay.ts` (`searchPixabay`, `downloadPixabayImage`) -> `@app/contracts` (`PIXABAY_IMAGE_HOSTS`), `fetch` tới `https://pixabay.com/api/`.

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, @tanstack/react-table 8.21.3, qrcode 1.5.4, @dnd-kit/core 6.3.1, lucide-react 1.89.0 (web và ui), class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3, vaul ^1.1.2, embla-carousel-react ^8.6.0 (web).

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss/@tailwindcss/vite 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Lưu ý
- Chưa kiểm advisory bảo mật cho `vaul` và `embla-carousel-react`.
- Sửa lỗi form danh mục không cần phụ thuộc mới.
- Migration là bước vận hành có backup (`db-migrate.ts`); lỗi hiện tại không đòi migration.

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel, Pixabay API (khoá `PIXABAY_API_KEY` từ `.env`, gọi từ server). Khoá từ môi trường, không commit.
