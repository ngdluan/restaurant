## Architecture Analysis

### System Overview
Monorepo Bun workspaces. Một tiến trình Bun/Elysia phục vụ API `/api`, SSE, ảnh upload và cả web build (TanStack Start) trên cùng một cổng (mặc định 3000, chỉ bind 127.0.0.1). SQLite (Drizzle) lưu dữ liệu. Ra Internet qua Cloudflare tunnel do `scripts/demo.ts` khởi động.

### Architectural Style
Modular monolith: `apps/server` (vỏ HTTP) gọi `packages/core` (logic miền theo bounded context) trên `packages/db` (schema/migration), chung `packages/contracts` (schema TypeBox) với `apps/web`. Bằng chứng: apps/server/src/api/services.ts, packages/core/src/*/index.ts.

### Component Relationships
```mermaid
flowchart LR
  Phone[Dien thoai khach] -->|HTTPS| Tunnel[Cloudflare tunnel]
  Staff[Trinh duyet nhan vien] --> Server
  Tunnel -->|http 127.0.0.1:PORT| Server[apps/server Elysia]
  Server --> Core[packages/core]
  Core --> DB[(SQLite via packages/db)]
  Core --> Files[(UPLOADS_DIR data/uploads)]
  Server --> Web[apps/web build SSR + static]
  Server --> AI[DeepSeek / Google AI]
  Web --> Contracts[packages/contracts]
  Server --> Contracts
  Env[.env / PUBLIC_BASE_URL] --> Config[apps/server/src/config.ts]
  Config --> Server
```
Text fallback: khách và nhân viên -> (tunnel) -> apps/server -> core -> SQLite và thư mục uploads; server phục vụ web build và gọi AI; config.ts đọc `.env`.

### Form danh mục, form nguyên liệu và ảnh (trọng tâm intent `ingredient-category-form`, commit 40a5050)
```mermaid
flowchart TD
  M4["routes/_staff.m4: MenuAdminScreen (state: name, description, image, editing, formOpen)"] --> MAV["MenuAdminView (tab useState dishes)"]
  M6["routes/_staff.m6: IngredientsScreen (state: form, image, editing, formOpen)"] --> IV["IngredientsView"]
  MAV --> CF["Card > form m4-category-form: cot don gap-3"]
  IV --> IF2["Card > form m6-form: cot don gap-3"]
  CF --> IMG["ImageField: placeholder span + nut Add image / Change / Remove"]
  IF2 --> IMG
  IMG --> DRW["ImageDrawer (vaul Portal) -> ImageDrawerBody: tab Upload, Pixabay"]
  DRW --> DRAFT["lib/image-draft.ts: ImageDraft max=1"]
  CF --> SAVE["submit: patch/create JSON -> applySingleImage -> reload"]
  IF2 --> SAVE
  REF["DishFormView: grid lg:grid-cols-2 (Card anh | Card truong)"] -. mau bo cuc tham chieu .-> CF
```
Text fallback: M4 và M6 mỗi màn giữ state form; View vẽ form một cột trong `Card`, trong đó `ImageField` là khối thứ 3-4 (sau tên, mô tả/đơn vị). `ImageField` mở `ImageDrawer`; mọi thao tác chỉ đổi `ImageDraft`, lưu form mới gọi API ảnh. `DishFormView` là mẫu hai cột để dùng lại.

Hiện trạng giao diện (đã kiểm):
- Form danh mục (menu-admin-view.tsx:368-443): `Card` > `<form className="flex flex-col gap-3">`; hàng Name (nhãn "Rename category"/"New category", `maxLength 60`) + nút "Fill with AI" (description từ name), Banner lỗi AI, Description (Textarea, 300), `ImageField` (nhãn "Category image", `idPrefix m4-category-image`), lỗi ảnh `error-m4-image`, nút Save/Cancel. Chỉ hiện khi `categoryFormOpen`.
- Form nguyên liệu (ingredients-view.tsx:187-244): `Card` > `<form className="flex flex-col gap-3">`; tiêu đề h2 "Add ingredient"/"Edit ingredient", Name (60), Unit (20), Stock, `ImageField` ("Ingredient image", `m6-image`), lỗi ảnh `error-m6-image`, Save/Cancel. Chỉ hiện khi `formOpen`.
- `ImageField` (image-field.tsx:43-98): không ảnh -> `span` placeholder 96 px (`ImagePlus`, `aria-hidden`, KHÔNG tương tác) + `Button` "Add image" (`${idPrefix}-open`); có ảnh -> `img` 96 px + "Change image" + "Remove image" + chữ "Saved with the form."; Drawer render nội bộ.
- Mẫu "placeholder là nút": `DishCarousel` ô "Upload image" (dish-carousel.tsx:62-75): `<button type="button" aria-label="Upload image">` viền đứt, `ImagePlus`, chữ, testid `dish-upload-tile`.
- Mẫu hai cột: `DishFormView` (dish-form-view.tsx:180-296): `grid gap-4 lg:grid-cols-2`, mỗi cột là `Card className="min-w-0"`; ô ảnh ở cột trái, trường ở cột phải; `ImageDrawer` đặt NGOÀI `<form>` (326-336).

Dữ liệu danh mục (packages/db/src/schema/menu-catalog.ts:6-20, đọc nhưng ngoài vùng phân tích sâu): `category {categoryId, name, nameKey (unique khi chưa archived), sortOrder, archived, description (nullable), imagePath (nullable)}`. KHÔNG có `title`; không i18n (nhãn web là chuỗi tiếng Anh cứng, không thư viện i18n). `AdminCategoryView` = `{categoryId, name, description, imageUrl, imageSrcSet, sortOrder, dishCount}`; `CreateCategoryBody {name, description?}`; `PatchCategoryBody {name?, description?, move?}` (packages/contracts/src/schemas.ts:508-586). Nguyên liệu: `{ingredientId, name, unit, stockQty, imageUrl, imageSrcSet, usedIn}` (view), body `{name, unit, stockQty}`.

Quyết định mở cho requirements: "title" nghĩa là (a) đổi nhãn/làm rõ ô Name thành "Title" (không đổi schema), hay (b) thêm cột `title` thật (schema Drizzle + migration có backup + contracts + core `admin-categories.ts` + route + view + test, và có thể cả AI-fill/seed). Chưa quyết ở bước này.

Lỗi M4 cũ (submit Pixabay nổi bọt qua Portal lên form danh mục) đã xử lý ở 6d39eef: `submitPixabaySearch` (image-drawer.tsx:227-236) gọi `preventDefault` + `stopPropagation`. Khi di chuyển markup form, giữ nguyên ràng buộc này hoặc đặt Drawer ngoài `<form>`.

### Màn sửa món M5 và đường ảnh (intent `dish-edit-redesign`)
```mermaid
flowchart TD
  Route["routes/_staff.m5 va m5_.$dishId"] --> Screen[DishFormScreen: useAsync + adminApi]
  Screen --> View["DishFormView: carousel anh + form co ban + luoi nguyen lieu"]
  View --> Drw[ImageDrawer ngoai form]
  Screen -->|PATCH/POST JSON| DishAPI["/admin/dishes"]
  Screen -->|PUT raw bytes| ImgAPI["/admin/dishes/id/image"]
  ImgAPI --> Prep["core.prepareDishImage: sniffImage + Bun.Image WebP 400/800/1200"]
  Prep --> Disk[writeUploadFiles: dish-hex.webp + -w400/-w800]
  Disk --> Serve["GET /uploads/:file (parseUploadName)"]
```
Text fallback: DishFormScreen lưu món bằng JSON trước, rồi gửi ảnh; server nhận diện loại ảnh từ nội dung, resize bằng `Bun.Image` ra WebP (quality 80) nhiều độ rộng, ghi `dish-<32hex>.webp` cùng `-w400`/`-w800`, phục vụ qua `/uploads/:file`. Ảnh danh mục dùng tiền tố `cat-` (packages/contracts/src/index.ts:84; ngoài vùng sâu), ảnh nguyên liệu tương tự.

Kiến trúc giao diện web chung: route `_staff.*` -> Screen (`useAsync` + `adminApi`) -> `*View` thuần nhận props -> `QueryTable`/`DataTable` (@tanstack/react-table); bộ UI `@app/ui` viết tay (cva + `cn`), nút icon là `IconButton`/`ACTION_ICONS`. Không shadcn CLI, không Radix, không thư viện form. Có `vaul` (components/drawer.tsx) và `embla-carousel-react`.

### Chế độ chạy (dev / build / start / migrate)
Trạng thái lúc quét `dev-prod-modes` (commit 91becea; không thuộc phạm vi intent hiện tại, chưa kiểm lại):
| Lệnh | Thực chất chạy gì | Ghi chú |
|---|---|---|
| `bun run dev` | dev hot reload | Ghi cần Origin trong `ALLOWED_ORIGINS`. |
| `bun run build` | `turbo run build` -> apps/web `bun --bun vite build` | Ghi apps/web/dist; áp migration. |
| `bun run db:migrate` | scripts/db-migrate.ts | Thủ công; từ chối nếu server đang chạy; backup `VACUUM INTO backups/`; luôn chạy `ensureNameKeys`. |
| `bun run demo` | scripts/demo.ts | migrate, build nếu thiếu dist, cloudflared nếu có `TUNNEL_NAME`, spawn server, kiểm `/health`. |
| `bun run start` | server production | |

Server nạp web build một lần (`loadWeb`); `startServer` từ chối khởi động khi còn migration chờ. DB: SQLite `DATABASE_PATH`; ảnh `UPLOADS_DIR` (mặc định `data/uploads`); backup giữ 10 bản.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`) -> route -> `core.*` trong transaction -> SQLite -> sự kiện SSE (`/realtime/stream`). Upload ảnh dùng ba pha: `prepare` (ngoài transaction: đọc thân giới hạn, kiểm nội dung, resize, ghi tệp), `write` (trong transaction đặt `imagePath`, tệp cũ xoá sau commit), `cleanup` khi thất bại; `purgeOrphans` dọn tệp mồ côi lúc khởi động. Danh sách quản trị: `GET` một lần, mảng trong `useAsync`, ghi rồi `reload()`. Bảng bếp: snapshot + SSE, `reduceKitchen`.

Ảnh trong form (dish, category, ingredient): mọi thao tác Drawer chỉ đổi `ImageDraft` phía client (lib/image-draft.ts); chỉ khi lưu form, `applyDishImages`/`applySingleImage` mới phát lại lên server (tệp -> PUT thân thô; ảnh Pixabay -> `POST /admin/images/pixabay/import` lấy blob rồi PUT). Lưu danh mục/nguyên liệu: JSON trước, ảnh sau; ảnh lỗi thì bản ghi đã lưu, form giữ `editing = savedId`.

### Key Design Decisions
- Một cổng cho API + web (spike S1); chỉ nghe loopback.
- Cấu hình đọc một lần trong config.ts; khoá API (DeepSeek, Google, Pixabay) đọc riêng ở `apps/server/src/ai/index.ts`, không vào AppConfig, không log.
- Tên tệp upload do server sinh: `<prefix><32hex>[-wN].<ext>`; `parseUploadName` chỉ phục vụ tên khớp mẫu.
- Idempotency-Key cho ghi (trừ PUT ảnh: `idempotency: false`, `bodyKind: "raw"`).
- Web: `*View` thuần nhận props để test bằng `renderToStaticMarkup`; khoá test bằng `data-testid` (form món `m5-*`, danh mục `m4-category-*`, nguyên liệu `m6-*`).
- Drawer ảnh dùng chung chỉ sửa draft, lưu theo form (FR3.6); drawer đặt NGOÀI mọi `<form>` hoặc chặn nổi bọt submit.

### Improvement Opportunities
- Hai form (danh mục, nguyên liệu) lặp bố cục và khối lỗi ảnh; có thể dùng chung một bố cục hai cột "ảnh trái, trường phải".
- `ImageField` chưa có chế độ placeholder là nút bấm (ô "Upload image" của `DishCarousel` đã có mẫu).
- Quyền bếp lặp ba nơi; `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`).

## Interaction Diagrams
Thêm/sửa danh mục kèm ảnh (hiện trạng):
```mermaid
sequenceDiagram
  participant U as Quan ly
  participant V as MenuAdminView (form danh muc)
  participant S as MenuAdminScreen
  participant D as ImageDrawer (Portal)
  participant A as adminApi
  U->>V: Add category / icon sua (formOpen = true)
  U->>V: bam o anh / Add image
  V->>D: open (ImageField state)
  U->>D: chon tep hoac anh Pixabay (chi doi ImageDraft)
  U->>V: Save
  V->>S: onSubmitCategory
  S->>A: POST|PATCH /admin/categories {name, description}
  S->>A: applySingleImage: PUT|DELETE image hoac importPixabay + PUT
  S->>S: reload, resetCategoryForm (dong form)
```
Text fallback: mở form; mở Drawer ảnh để chọn (chỉ đổi draft); Save gửi JSON danh mục rồi áp ảnh; thành công thì tải lại danh sách và đóng form.

Lưu món kèm ảnh: lưu món (JSON) trước; rồi PUT ảnh thô; server kiểm nội dung, resize WebP, ghi tệp, đặt `imagePath` trong transaction, xoá tệp cũ sau commit; nếu ảnh lỗi, món vẫn đã lưu.

"Fill with AI" cho món: web `requestFill(name)` -> `POST /admin/dishes/ai-fill {name}` -> `core.aiAssistant.fillDish` (DeepSeek trước, Google dự phòng) -> `applyFill` chỉ đổi form khi thành công. Danh mục tương tự qua `POST /admin/categories/ai-fill {name}` -> `{description}`.

Bếp đổi trạng thái món: web gọi `POST /items/{id}/advance {expectedStatus, version}`; server kiểm quyền, ghi trong transaction, phát `item.changed` qua SSE; lệch `version` -> 409 `STATUS_CONFLICT`; `reduceKitchen` cập nhật bảng.

Mở phiên và sinh QR: waiter `POST /api/sessions {tableId}` -> core `openSession` -> server ghép `joinBaseUrl(config)` + `/join/<code>` -> 201 `{session, joinUrl, expiresAt}` -> web vẽ QR. Khởi động `bun run demo`: migrate (có backup) -> build web nếu thiếu dist -> spawn server -> kiểm `/health`.
