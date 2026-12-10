## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web (components dish-form-screen.tsx, dish-form-view.tsx, ingredients-view.tsx, menu-admin-view.tsx; lib/ai-fill.ts, lib/admin.ts; routes `_staff.m5`, `_staff.m5_.$dishId`; package.json)
  - apps/server (api/uploads.ts, api/menu-routes.ts, api/ai-routes.ts, ai/index.ts, config.ts, .env.example đọc kèm)
  - packages (db/src/schema/menu-catalog.ts; contracts/src/index.ts và schemas.ts phần admin dish/category/ingredient; core/src/menu-catalog/dish-image.ts; core/src/uploads/*; ui/package.json, ui/src/index.ts)
- **Skimmed only**: apps/web/src/components (các view khác), apps/web/test, apps/server/test, packages/core (các context khác), packages/db/drizzle (chỉ liệt kê 0000-0005), apps/server/src/ai/deepseek.ts và google.ts.
- **Left out**: node_modules/, apps/web/dist/, các thư mục build output (theo .gitignore).

### Packages Found
- @app/web — app — TypeScript/React 19 (TanStack Start) — giao diện khách và nhân viên
- @app/server — app — TypeScript/Bun + Elysia — API, SSE, upload, host web
- @app/contracts — lib — TypeBox schemas, hằng số ảnh
- @app/core — lib — logic miền (menu-catalog, uploads, ai-assistant...)
- @app/db — lib — Drizzle SQLite schema + migration 0000-0005
- @app/ui — lib — Button, Card, Input, Textarea, Label, Banner, Field, IconButton, ACTION_ICONS (viết tay, cva)

### Build System
- **Type**: Bun workspaces + Turborepo
- **Config Files**: package.json, turbo.json, biome.json, tsconfig.base.json, apps/web/vite config, bunfig.toml
- **Build Dependencies**: web -> contracts, ui; server -> core, db, contracts; core -> contracts, db

### APIs Discovered
- REST admin — apps/server/src/api/menu-routes.ts — GET/POST /admin/categories, PATCH/DELETE /admin/categories/{id}; GET/POST /admin/dishes, PATCH/DELETE /admin/dishes/{id}; PUT/DELETE /admin/dishes/{id}/image (raw body, một ảnh); GET/POST /admin/ingredients, PATCH/DELETE /admin/ingredients/{id}
- REST AI — apps/server/src/api/ai-routes.ts — POST /admin/dishes/ai-fill (chỉ điền món: body `{name}`), POST /sessions/{id}/assistant
- File — GET /uploads/:file (api/uploads.ts) công khai, cache immutable; tên `<prefix><32 hex>[-w400|-w800].webp`
- Không có route: upload ảnh danh mục/nguyên liệu, tìm ảnh Pixabay, upload nhiều ảnh, AI fill danh mục, tồn kho nguyên liệu.

### Frameworks & Libraries
- React 19.3.1, TanStack Router/Start 1.17x, @tanstack/react-table 8.21.3, lucide-react 1.89.0, @dnd-kit/core 6.3.1, qrcode 1.5.4 (apps/web)
- class-variance-authority 0.7.1, clsx, tailwind-merge 3.7.3 (packages/ui)
- THIẾU: embla-carousel(-react), vaul / Radix / @radix-ui/react-dialog, components.json shadcn, thư viện form (react-hook-form), PIXABAY_API_KEY trong env/config. Bộ UI hiện là viết tay kiểu shadcn.
- Resize ảnh: `Bun.Image` có sẵn (core/menu-catalog/dish-image.ts), WebP quality 80, widths 400/800/1200.

### Test Coverage
- **Test Directories**: apps/web/test (m5.test.tsx cho form món, u8-fill.test.tsx cho AI fill, m6, m4), apps/server/test (menu-routes, uploads, dish-image-variants, ai-routes, u8-*), packages/ui/test
- **Test Frameworks**: bun test; web test dùng `renderToStaticMarkup` + `data-testid`
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict; `bun run verify`
- **CI/CD**: không có
- **Documentation**: comment đầu tệp gắn mã BR/AC; docs/RUNNING-AND-MANUAL-TESTING.md

### Technical Debt Signals
- `dish` lưu nguyên liệu bằng cột JSON `ingredient_ids` (menu-catalog.ts), không có bảng liên kết nên không có định lượng theo món.
- `dish.imagePath` chỉ một ảnh; `category` không có description/image; `ingredient` không có ảnh/tồn kho (chỉ name, nameKey, unit).
- Ảnh chỉ là PUT thân thô cho một món; DishFormScreen lưu món bằng JSON rồi mới gửi ảnh (hai bước).
- Danh mục sửa bằng Rename trong menu-admin-view (chỉ name), tạo bằng `CreateCategoryBody {name}`.
- AI fill hiện tại khoá theo món (`AiFillBodySchema` name), chuỗi/giao diện tiếng Anh cứng.

## Handoff Summary
- **Intent-relevant finding**: Màn sửa món hiện là `DishFormScreen` (apps/web/src/components/dish-form-screen.tsx, route `/m5` và `/m5/$dishId`) + `DishFormView` (dish-form-view.tsx): form một cột max-w-2xl, một ảnh `<input type=file>`, nguyên liệu là checkbox từ `ingredientIds`. Chưa có carousel/Drawer/Pixabay/số lượng; nền upload (sniffImage, Bun.Image resize WebP 400/800/1200, writeUploadFiles, purgeOrphans, prefix UPLOAD_PREFIXES) dùng lại được nhưng chỉ cho `dish-` và `logo-`.
- **Risks / follow-up**: Cần migration schema mới (nhiều ảnh món, bảng dish_ingredient có quantity, ingredient image + stock, category description + image); `UPLOAD_PREFIXES`/`UPLOAD_EXTENSIONS` và `parseUploadName` (api/uploads.ts) cần prefix mới; thêm PIXABAY_API_KEY vào secrets.ts (không commit, quy tắc project); embla-carousel và Drawer (vaul hoặc Radix) phải thêm, chốt phiên bản bằng Context7 ở design; test cũ m5/u8-fill khoá `data-testid` m5-*.
