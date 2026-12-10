# Component Inventory

## apps/server (chỉ lướt, trừ menu-routes)
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. `main.ts`, `server.ts`, `web.ts`, `config.ts`, `bootstrap.ts`, `api/routes.ts`, `api/ai-routes.ts`, `api/uploads.ts`, `api/pipeline.ts`, `ai/index.ts` (DeepSeek trước, Google dự phòng; đọc `PIXABAY_API_KEY`), `pixabay.ts` (`searchPixabay`, `downloadPixabayImage`), `realtime/index.ts`.

### menu-routes
`apps/server/src/api/menu-routes.ts`: danh mục, món, nguyên liệu, ảnh danh mục/nguyên liệu/gallery món, proxy Pixabay (xem api-documentation.md).

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode, vaul ^1.1.2, embla-carousel-react ^8.6.0.

### Thành phần trọng tâm của intent `ingredient-category-form`
Mỗi thành phần dưới đây có một mục `###` riêng.

### MenuAdminScreen
routes/_staff.m4.tsx. Giữ state form danh mục (`name`, `description`, `image: ImageDraft`, `editing`, `editingImage`, `formOpen`, `aiBusy`, `aiError`), `submitCategory` (PATCH/POST rồi `applySingleImage`, rồi `resetCategoryForm`), `aiFillCategory`, `onEditCategory` nạp dữ liệu vào form. Thêm trường `title` cần thêm state ở đây.

### MenuAdminView
components/menu-admin-view.tsx. View thuần: `Tabs` (mặc định `dishes`), form danh mục (`<form data-testid="m4-category-form">`, một cột trong `Card`, hiện khi `categoryFormOpen`), bảng danh mục và bảng món (`QueryTable`), `Dialog` xoá món. Testid: `m4-category-name`, `m4-category-description`, `m4-category-ai`, `m4-category-save`, `m4-category-cancel`, `m4-add-category`, `error-m4-image`, `m4-category-image-field`.

### IngredientsScreen
routes/_staff.m6.tsx. State `form`, `image`, `editing`, `editingImage`, `formOpen`; `submit` lưu JSON rồi ảnh; `closeForm`.

### IngredientsView
components/ingredients-view.tsx. `IngredientForm {name, unit, stockQty}`, `BLANK_INGREDIENT`, `parseStock`, `usedInText`, `ingredientBody`; form một cột trong `Card` (`m6-form`, `m6-name`, `m6-unit`, `m6-stock`, `m6-save`, `m6-cancel`, `m6-add`, `error-m6-image`); bảng nguyên liệu (`QueryTable`).

### ImageField
components/image-field.tsx. Trường ảnh đơn (danh mục, nguyên liệu); props `label`, `draft`, `onDraft`, `suggestedQuery`, `idPrefix`, `progress?`. Không ảnh: `span` placeholder 96 px không tương tác + nút "Add image" (`${idPrefix}-open`). Có ảnh: `img` (`${idPrefix}-preview`) + "Change image" + "Remove image" (`${idPrefix}-remove`). Thu hồi `blob:` URL; render `ImageDrawer`. Chỉ hai form trên dùng nó.

### ImageDrawer
components/image-drawer.tsx. Drawer ảnh dùng chung (cũng dùng bởi `DishFormView`): `ImageDrawerBody` (tab Upload/Pixabay), `CurrentImages`, `UploadPanel`, `PixabayPanel`, `submitPixabaySearch` (chặn nổi bọt submit), `pixabayErrorText`, `coverOf`. Prop `idPrefix`, `title`, `open`, `onOpenChange`. `Drawer*` bọc `vaul` ở components/drawer.tsx (Portal).

### DishFormView
components/dish-form-view.tsx. Mẫu bố cục hai cột: `<form>` > `div.grid.gap-4.lg:grid-cols-2` > `Card.min-w-0` ảnh (carousel) | `Card.flex.min-w-0.flex-col.gap-3` trường nhập; dưới là `Card` lưới nguyên liệu; `ImageDrawer` ngoài form. Cũng chứa `DishForm`, `BLANK_DISH`, `dishBody`, `parseWhole`, `DiscountPreview`.

### DishCarousel
components/dish-carousel.tsx. Embla carousel; ô "Upload image" là `<button type="button" aria-label="Upload image">` viền đứt `border-dashed`, `ImagePlus` + chữ (testid `dish-upload-tile`): mẫu "placeholder chính là nút mở Drawer".

### image-draft (lib)
lib/image-draft.ts: `ImageDraft {items, max}`, `draftFromSingle`, `draftFromDish`, `addFiles`, `addPixabay`, `setCover`, `moveImage`, `removeImage`, `blobUrls`, `isDirty`, `applyDishImages`, `applySingleImage`, `checkImageFile`, `IMAGE_ACCEPT`.

### adminApi (lib)
lib/admin.ts: `adminApi` (`list/create/patch/deleteCategory`, `set/clearCategoryImage`, `aiFillCategory`, `list/create/patch/deleteIngredient`, `set/clearIngredientImage`, `searchPixabay`, `importPixabay`, dish APIs), `fieldErrors`.

### Thành phần còn lại của apps/web (chỉ lướt)
Bảng dùng chung `QueryTable`, `DataTable`, `Table*`, `Popover`, `DataTableSearch`, `DataTableFilters`, `DataTablePagination`; `Tabs`, `TabPanel`; `OverflowMenu`; bếp K1 (`KitchenScreen`, `KitchenBoard`, `KitchenItemCard`, `StatusIconBadge`, `ItemMenu`, `DecisionDialog`); phục vụ, thanh toán, trợ lý AI.

## packages/contracts (chỉ đọc phần liên quan)
Schema TypeBox: `AdminCategoryViewSchema`, `CreateCategoryBodySchema`, `PatchCategoryBodySchema`, `AdminIngredientViewSchema`, `CreateIngredientBodySchema`, `AiFillCategoryBodySchema`, `AiFillCategoryResponseSchema`, hằng ảnh.

## packages/core (chỉ đọc phần liên quan)
`menu-catalog/admin-categories.ts` (`checkName`, `checkDescription` tối đa 300, tạo, đổi tên, đổi chỗ, ảnh), `admin-ingredients`, `dish-image`, `uploads`, `ai-assistant`.

## packages/db (chỉ đọc phần liên quan)
Drizzle SQLite, migration 0000-0006, `category {categoryId, name, nameKey, sortOrder, archived, description, imagePath}`, `ensureNameKeys`.

## packages/ui
Viết tay kiểu shadcn (cva + `cn`): `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; mặc định `type="button"`), `Card`, `Badge`, `Input`, `Textarea`, `Label`, `Banner`, `Field` (nhãn + control + lỗi, `data-testid="field-<controlId>"`), `IconButton`, `ACTION_ICONS`, `Dialog`, `cn`; `theme.css`.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
