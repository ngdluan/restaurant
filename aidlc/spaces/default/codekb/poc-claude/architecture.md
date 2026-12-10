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

### Màn sửa món M5 và đường ảnh (intent `dish-edit-redesign`)
Sơ đồ dưới là hiện trạng lúc quét `dish-edit-redesign` (trước commit bda241b, chưa kiểm lại ở lần quét `category-edit-form`; M5 nay dùng carousel + `ImageDrawer` đặt ngoài `<form>`, dish-form-view.tsx:182, 326).
```mermaid
flowchart TD
  Route["routes/_staff.m5 va m5_.$dishId"] --> Screen[DishFormScreen: useAsync + adminApi]
  Screen --> View[DishFormView thuan, form mot cot max-w-2xl]
  View --> Img["input file: MOT anh dish"]
  View --> Ing["checkbox nguyen lieu: dish.ingredientIds"]
  View --> AIB[FillWithAiButton -> lib/ai-fill.ts]
  Screen -->|PATCH/POST JSON| DishAPI["/admin/dishes"]
  Screen -->|PUT raw bytes| ImgAPI["/admin/dishes/id/image"]
  AIB -->|POST name| FillAPI["/admin/dishes/ai-fill"]
  ImgAPI --> Prep["core.prepareDishImage: sniffImage + Bun.Image WebP 400/800/1200"]
  Prep --> Disk[writeUploadFiles: dish-hex.webp + -w400/-w800]
  Disk --> Serve["GET /uploads/:file (parseUploadName)"]
```
Text fallback: DishFormScreen lưu món bằng JSON trước, rồi PUT thân thô một ảnh; server nhận diện loại ảnh từ nội dung, resize bằng `Bun.Image` ra WebP (quality 80) nhiều độ rộng, ghi `dish-<32hex>.webp` cùng `-w400`/`-w800`, và phục vụ qua `/uploads/:file`.

Dữ liệu hiện trạng lúc đó (packages/db/src/schema/menu-catalog.ts): `category {categoryId, name, nameKey, sortOrder, archived}` (không mô tả/ảnh); `dish {..., imagePath (một ảnh), ingredientIds JSON text[], sellingPrice, originalPrice, discountPct, kcal, bestPick, hidden, soldOut, archived, everOrdered, embedding}`; `ingredient {ingredientId, name, nameKey, unit}` (không ảnh, không tồn kho). Không có bảng liên kết món-nguyên liệu, nên không có định lượng theo món. (Đã thay đổi sau `dish-edit-redesign`; `packages/db` chưa kiểm lại ở lần quét này. `AdminCategoryView` nay có `description`, `imageUrl`, `imageSrcSet`, theo apps/web/src/routes/_staff.m4.tsx:141-144.)

Kiến trúc giao diện web chung: route `_staff.*` -> Screen (`useAsync` + `adminApi`) -> `*View` thuần nhận props -> `QueryTable`/`DataTable` (@tanstack/react-table); bộ UI `@app/ui` viết tay (cva + `cn`), nút icon là `IconButton`/`ACTION_ICONS` (chưa commit). Không shadcn CLI (không components.json), không Radix, không thư viện form. Hiện có `vaul` (Drawer, components/drawer.tsx) và `embla-carousel-react` trong apps/web/package.json.

### Màn thực đơn M4, form danh mục và Drawer ảnh (trọng tâm intent `category-edit-form`)
```mermaid
flowchart TD
  Route["routes/_staff.m4: MenuAdminScreen (state form danh muc)"] --> View["MenuAdminView (Tabs useState categories)"]
  View --> Form["form onSubmit=onSubmitCategory (menu-admin-view.tsx:357)"]
  Form --> IF["ImageField (image-field.tsx)"]
  IF --> Drw["ImageDrawer -> vaul Portal (DOM ngoai form, React tree trong form)"]
  Drw --> Px["PixabayPanel: form onSubmit rieng (image-drawer.tsx:276)"]
  Px -. "submit event noi bot qua Portal" .-> Form
  Form --> Sub["submitCategory -> run -> patch/create + applySingleImage -> resetCategoryForm"]
```
Text fallback: `MenuAdminScreen` giữ state form danh mục và truyền xuống `MenuAdminView`; form danh mục chứa `ImageField`, nó render `ImageDrawer` (vaul Portal) mà React tree vẫn nằm trong form; `PixabayPanel` có `<form onSubmit>` riêng, sự kiện `submit` của React nổi bọt theo React tree (không theo DOM) qua Portal lên `onSubmitCategory`, kích hoạt lưu rồi `resetCategoryForm` xoá trắng form.

Trạng thái UI M4 hiện tại: `tab` là `useState("categories")` cục bộ trong `MenuAdminView` (menu-admin-view.tsx:94); form danh mục luôn render trong `TabPanel` categories (dòng 355-427) và các prop `editingCategory`, `categoryName`... đến từ `MenuAdminScreen` (_staff.m4.tsx:14-162); không có khái niệm "form đang mở/đóng". `Tabs` giữ mọi panel trong DOM (panel không chọn `hidden`), nên state `PixabayPanel` (query, kết quả, ảnh đã chọn) không mất khi đổi tab trong drawer.

### Chế độ chạy (dev / build / start / migrate)
Trạng thái lúc quét `dev-prod-modes` (trước commit 91becea; không thuộc phạm vi intent hiện tại, chưa kiểm lại):
| Lệnh | Thực chất chạy gì | Ghi chú |
|---|---|---|
| `bun run dev` | `bun --env-file=.env run apps/server/src/main.ts` | (cũ) Chỉ server, không hot reload. |
| `bun run build` | `turbo run build` -> apps/web `bun --bun vite build` | Ghi apps/web/dist. |
| `bun run db:migrate` | scripts/db-migrate.ts | Thủ công; từ chối nếu server đang chạy; backup `VACUUM INTO backups/`; luôn chạy `ensureNameKeys`. |
| `bun run demo` | scripts/demo.ts | migrate, build nếu thiếu dist, cloudflared nếu có `TUNNEL_NAME`, spawn server, kiểm `/health`. |
| `bun --bun vite dev` (apps/web) | Vite dev, proxy `/api` -> 127.0.0.1:3000 | Ghi cần Origin trong `ALLOWED_ORIGINS`. |

Server nạp web build một lần (`loadWeb`); `startServer` từ chối khởi động khi còn migration chờ. DB: SQLite `DATABASE_PATH`; ảnh `UPLOADS_DIR` (mặc định `data/uploads`, ghép đôi với DB); backup giữ 10 bản.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`) -> route -> `core.*` trong transaction -> SQLite -> sự kiện SSE (`/realtime/stream`). Upload ảnh dùng ba pha: `prepare` (ngoài transaction: đọc thân giới hạn, kiểm nội dung, resize, ghi tệp), `write` (trong transaction đặt `imagePath`, tệp cũ xoá sau commit `removeUploadAfterCommit`), `cleanup` khi thất bại; `purgeOrphans` dọn tệp mồ côi lúc khởi động (theo từng prefix). Danh sách quản trị: `GET` một lần, mảng trong `useAsync`, ghi rồi `reload()`. Bảng bếp: snapshot + SSE, `reduceKitchen`.

Ảnh trong form (dish, category, ingredient): mọi thao tác Drawer chỉ đổi `ImageDraft` phía client (lib/image-draft.ts); chỉ khi lưu form, `applyDishImages`/`applySingleImage` mới phát lại lên server (tệp -> PUT thân thô; ảnh Pixabay -> `POST /admin/images/pixabay/import` lấy blob rồi PUT).

### Key Design Decisions
- Một cổng cho API + web (spike S1); chỉ nghe loopback.
- Cấu hình đọc một lần trong config.ts; khoá API (DeepSeek, Google, Pixabay) đọc riêng ở `apps/server/src/ai/index.ts` (`loadAssistantSecrets`, `PIXABAY_API_KEY` dòng 28), không vào AppConfig, không log.
- Tên tệp upload do server sinh: `<prefix><32hex>[-wN].<ext>`, prefix `logo-`/`dish-` (`UPLOAD_PREFIXES`), phần mở rộng theo prefix (`UPLOAD_EXTENSIONS`: dish không SVG); `parseUploadName` chỉ phục vụ tên khớp mẫu.
- Idempotency-Key cho ghi (trừ PUT ảnh: `idempotency: false`, `bodyKind: "raw"`).
- Liên kết QR do server dựng (`joinBaseUrl`).
- Quyền bếp định nghĩa ở ba nơi (web, `X_ROLES`/`CHANNEL_ROLES`, `NEXT`/`BACK`).
- Web: `*View` thuần nhận props để test bằng `renderToStaticMarkup`; khoá test bằng `data-testid` (form món: `m5-*`, danh mục: `m4-category-*`).
- Drawer ảnh dùng chung chỉ sửa draft, lưu theo form (FR3.6); drawer nên đặt NGOÀI mọi `<form>` hoặc chặn nổi bọt submit.

### Improvement Opportunities
- Lỗi form danh mục: tách `ImageField`/`ImageDrawer` khỏi cây `<form>` (như dish-form-view.tsx:326), hoặc `stopPropagation` ở submit của Pixabay, hoặc không dùng `<form>` lồng; kiểm tra cùng mẫu ở M6 (ingredients-view.tsx:176-209).
- Thêm trạng thái "form danh mục mở" (nút "Add category" + icon sửa), mặc định tab Dishes.
- Quyền bếp lặp ba nơi; `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`).

## Interaction Diagrams
Sửa danh mục, chọn ảnh Pixabay (lỗi hiện tại):
```mermaid
sequenceDiagram
  participant U as Quan ly
  participant F as form danh muc (MenuAdminView)
  participant D as ImageDrawer (Portal)
  participant P as PixabayPanel form
  participant S as MenuAdminScreen
  U->>F: bam icon sua (onEditCategory nap name, description, image)
  U->>F: bam Add image
  F->>D: open
  U->>P: Search (submit) hoac Enter
  P->>P: preventDefault, run(1)
  P-->>F: submit noi bot qua React tree
  F->>S: onSubmitCategory
  S->>S: run: patch/create + applySingleImage
  S->>S: resetCategoryForm (name, description, image rong)
```
Text fallback: bấm sửa nạp dữ liệu; mở drawer; bấm Search trong Pixabay phát `submit` lồng; React chuyển nó lên form danh mục; `submitCategory` lưu rồi `resetCategoryForm` xoá trắng mọi trường.

Lưu món kèm ảnh (hiện trạng lúc quét `dish-edit-redesign`):
```mermaid
sequenceDiagram
  participant U as Quan ly
  participant S as DishFormScreen
  participant A as adminApi / api()
  participant R as menu-routes.ts
  participant C as core.menuCatalog
  participant D as Disk uploads + SQLite
  U->>S: Save dish (co file anh)
  S->>A: POST|PATCH /admin/dishes (JSON, Idempotency-Key)
  A->>R: dish body
  R-->>S: dish {dishId}
  S->>A: PUT /admin/dishes/id/image (raw bytes)
  A->>R: prepare: readLimited, sniffImage
  R->>C: prepareDishImage (Bun.Image resize WebP)
  C->>D: writeUploadFiles dish-hex(.webp, -w400, -w800)
  R->>C: setDishImage(tx) dat imagePath, xoa tep cu sau commit
  C-->>S: AdminDishView {imageUrl}
```
Text fallback: lưu món (JSON) trước; rồi PUT ảnh thô; server kiểm nội dung, resize WebP, ghi tệp, đặt `imagePath` trong transaction, xoá tệp cũ sau commit; nếu ảnh lỗi, món vẫn đã lưu.

"Fill with AI" cho món: web `requestFill(name)` -> `POST /admin/dishes/ai-fill {name}` -> `core.aiAssistant.fillDish` (DeepSeek trước, Google dự phòng) -> `{categoryId, ingredientIds<=12, newIngredientNames, ...}` -> `applyFill` chỉ đổi form khi thành công.

Bếp đổi trạng thái món và cập nhật bảng:
```mermaid
sequenceDiagram
  participant K as KitchenBoard (web)
  participant P as pipeline.ts authorize
  participant R as routes.ts
  participant C as core.kitchen
  participant H as SSE hub
  participant M as merge.ts reduceKitchen
  K->>P: POST /items/{id}/advance {expectedStatus, version}
  P->>R: write(tx) sau X_ROLES
  R->>C: advance(tx, actor, id, cmd)
  C-->>R: OrderItemView moi (version+1)
  R-->>K: 200 item
  C-->>H: item.changed (kenh kitchen, seq)
  H-->>M: envelope tren SSE
  M-->>K: items moi
```
Text fallback: web gọi advance kèm `expectedStatus`/`version`; server kiểm quyền, ghi trong transaction, phát `item.changed`; lệch `version` -> 409 `STATUS_CONFLICT`.

Mở phiên và sinh QR: waiter `POST /api/sessions {tableId}` -> core `openSession` -> server ghép `joinBaseUrl(config)` + `/join/<code>` -> 201 `{session, joinUrl, expiresAt}` -> web vẽ QR từ `joinUrl`. Khởi động `bun run demo`: migrate (có backup) -> build web nếu thiếu dist -> spawn server -> kiểm `/health`.
