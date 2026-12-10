# Component Inventory

## apps/server
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. Chứa `main.ts`, `server.ts` (`startServer`), `web.ts`, `config.ts` (`uploadsDir`, `ASSISTANT_*`), `bootstrap.ts`, `api/routes.ts`, `api/menu-routes.ts` (categories, dishes, `PUT/DELETE /admin/dishes/{id}/image`, ingredients), `api/ai-routes.ts` (assistant, `/admin/dishes/ai-fill`), `api/uploads.ts` (`serveUpload`, `parseUploadName`), `api/pipeline.ts`, `ai/index.ts` (`loadAssistantSecrets`, `buildProviders`: DeepSeek trước, Google dự phòng), `realtime/index.ts`.

Cập nhật theo quét intent `category-edit-form` (commit bda241b): `api/menu-routes.ts` nay còn có ảnh danh mục (`PUT|DELETE /admin/categories/{categoryId}/image`), ảnh nguyên liệu, gallery món (`POST /admin/dishes/{dishId}/images`, `PUT .../images/order`, `DELETE .../images/{imageId}`) và proxy Pixabay (`GET /admin/images/pixabay`, `POST /admin/images/pixabay/import`); `pixabay.ts` (`searchPixabay`, `downloadPixabayImage`, chỉ host trong `PIXABAY_IMAGE_HOSTS`, `PIXABAY_PER_PAGE` 24); `ai/index.ts` đọc `PIXABAY_API_KEY`.

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode, vaul ^1.1.2, embla-carousel-react ^8.6.0.

### Màn sửa món M5 và liên quan (trọng tâm intent `dish-edit-redesign`)
Bảng dưới là trạng thái lúc quét `dish-edit-redesign` (trước commit bda241b); phần "Cập nhật" bên dưới là hiện trạng đã kiểm lại.
| Thành phần | Tệp | Vai trò hiện tại |
|---|---|---|
| `DishFormScreen` | components/dish-form-screen.tsx | Trạng thái form, `useAsync` cho categories/ingredients/dishes, lưu hai bước (JSON rồi ảnh), "Fill with AI" |
| `DishFormView` + `dishBody`, `parseWhole`, `DiscountPreview`, `BLANK_DISH` | components/dish-form-view.tsx | Form một cột max-w-2xl: Name, Category (`<select>`), Description, giá bán/gốc, kcal, Best Pick, nguyên liệu (hộp kiểm), ảnh (`input file`, xem trước 160 px, Remove image); testid `m5-*` |
| `FillWithAiButton`, `AiSuggestedTag` | components/assistant/ | Nút AI fill và nhãn "AI suggested" theo trường |
| `lib/ai-fill.ts` | lib/ | `requestFill`, `applyFill`, `editedFields`, `AI_FIELD_LABELS` (trường: categoryId, description, kcal, ingredientIds) |
| `MenuAdminView` (M4) | components/menu-admin-view.tsx | Bảng danh mục (Rename, ↑↓, Delete) và bảng món (Sold out, Hide, Edit, Delete); danh mục chỉ có tên |
| `IngredientsView` (M6) | components/ingredients-view.tsx | Bảng `{name, unit}` + số món dùng, form thêm/sửa; không ảnh, không tồn kho |
| `adminApi` | lib/admin.ts | `listCategories/Ingredients/Dishes`, `createDish`, `patchDish`, `setDishImage`, `clearDishImage`, `checkDishImageFile`, `dishImageErrorText`, `fieldErrors` |
Thiếu so với thiết kế mới (lúc đó): Embla carousel, Drawer dùng chung (upload nhiều tệp + Pixabay), lưới thẻ nguyên liệu, trường tồn kho/định lượng, form danh mục giàu.

### Cập nhật hiện trạng: menu M4, danh mục và Drawer ảnh (trọng tâm intent `category-edit-form`)
| Thành phần | Tệp | Vai trò / ghi chú |
|---|---|---|
| `MenuAdminScreen` (route `/_staff/m4`) | routes/_staff.m4.tsx (162 dòng) | Giữ toàn bộ state form danh mục (`name`, `description`, `image: ImageDraft`, `editing`, `editingImage`, `aiBusy`...), `submitCategory` (PATCH/POST rồi `applySingleImage`, rồi `resetCategoryForm`), `aiFillCategory`, `onEditCategory` nạp dữ liệu vào form |
| `MenuAdminView` | components/menu-admin-view.tsx (487 dòng) | View thuần: `Tabs` (`useState("categories")`) với hai tab Categories, Dishes; form danh mục (`<form onSubmit>`, testid `m4-category-form`) luôn hiện trong TabPanel categories, chứa `ImageField`; bảng danh mục và bảng món (`QueryTable`) |
| `ImageField` | components/image-field.tsx (98 dòng) | Trường ảnh đơn (danh mục, nguyên liệu): xem trước, nút "Add image"/"Change image", "Remove image", thu hồi `blob:` URL; render `ImageDrawer` BÊN TRONG cây React của form chứa nó |
| `ImageDrawer`, `ImageDrawerBody`, `UploadPanel`, `PixabayPanel`, `CurrentImages`, `pixabayErrorText`, `coverOf` | components/image-drawer.tsx (498 dòng) | Drawer ảnh dùng chung: tab Upload/Pixabay, danh sách ảnh hiện tại, tiến trình lưu; `PixabayPanel` có `<form onSubmit>` riêng (dòng 276) với nút submit "Search" |
| `Drawer*` | components/drawer.tsx | Bọc `vaul`; `DrawerContent` dùng `DrawerPrimitive.Portal` (DOM ngoài form, React tree vẫn trong form) |
| `Tabs`, `TabPanel` | components/tabs.tsx | Tabs kiểu WAI-ARIA, controlled; mọi panel luôn có trong DOM, panel không chọn `hidden` (state trong panel được giữ) |
| `lib/image-draft.ts` | lib/ | `ImageDraft`, `draftFromSingle`, `draftFromDish`, `addFiles`, `addPixabay`, `setCover`, `moveImage`, `removeImage`, `blobUrls`, `isDirty`, `applyDishImages`, `applySingleImage` |
| `adminApi` (mở rộng) | lib/admin.ts | thêm `setCategoryImage`, `clearCategoryImage`, `searchPixabay`, `importPixabay`, `aiFillCategory` |
Mẫu đúng để tham chiếu: `DishFormView` đặt `ImageDrawer` NGOÀI `<form>` (components/dish-form-view.tsx:326-336). `IngredientsView` dùng `ImageField` BÊN TRONG `<form>` (ingredients-view.tsx:176, 209) cùng mẫu với M4.

### Bảng dữ liệu dùng chung (chưa commit)
`QueryTable`, `DataTable`, `Table*`, `Popover`, `DataTableSearch`, `DataTableFilters`, `DataTablePagination`; cột `actions` dùng `IconButton` (action-icon-buttons).

### Thành phần bảng bếp K1
`KitchenScreen`, `KitchenBoard`, `KitchenItemCard`, `StatusIconBadge`, `ItemMenu`, `DecisionDialog`, `lib/kitchen.ts`, `realtime/merge.ts`.

## packages/contracts
Schema TypeBox, sự kiện, lỗi, vai trò. Liên quan: hằng ảnh (`DISH_IMAGE_*`, `UPLOAD_PREFIXES`, `UPLOAD_EXTENSIONS`), `AdminCategoryViewSchema`, `AdminIngredientViewSchema`, `AdminDishView`, `CreateDishBody`, `CreateCategoryBody`, `CreateIngredientBody`, `AiFillBodySchema`.

## packages/core
Logic miền theo bounded context. Liên quan: `menu-catalog` (`admin-dishes`, `admin-categories`, `admin-ingredients`, `dish-image` với `prepareDishImage`/`setDishImage`/`cleanupDishImage`/`makeWebpCopies` dùng `Bun.Image`, `dish-image-urls`), `uploads` (`newUploadName`, `writeUploadFiles`, `removeUploadAfterCommit`, `purgeOrphans`, `sniffImage`), `ai-assistant` (`fillDish`).

## packages/db
Schema Drizzle SQLite, 6 migration (0000-0005), `openDatabase`, `ensureNameKeys`. Bảng liên quan: `category`, `dish` (`imagePath` một ảnh, `ingredientIds` JSON), `ingredient` (`name`, `nameKey`, `unit`). (Chưa kiểm lại ở lần quét này; có thể đã đổi sau `dish-edit-redesign`.)

## packages/ui
Viết tay kiểu shadcn (cva + `cn`). `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; mặc định `type="button"`, components.tsx:43), `buttonVariants`, `Card`, `Badge`, `StatusBadge`, `Input`, `Textarea`, `Label`, `Banner`, `Field`, `IconButton`, `ACTION_ICONS` (chưa commit), `Dialog` (được `menu-admin-view.tsx` import), `cn`; `theme.css`. Phụ thuộc: cva, clsx, lucide-react, react, tailwind-merge.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
