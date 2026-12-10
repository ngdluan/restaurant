## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/routes/_staff.m4.tsx
  - apps/web/src/components/menu-admin-view.tsx
  - apps/web/src/components/image-field.tsx
  - apps/web/src/components/image-drawer.tsx
  - apps/web/src/components/drawer.tsx
  - apps/web/src/components/tabs.tsx
  - apps/web/src/lib/image-draft.ts
  - apps/web/src/components/dish-form-view.tsx (vị trí form và ImageDrawer, dòng 170-339)
  - apps/web/test/m4.test.tsx, apps/web/test/menu-admin-tabs.test.tsx, apps/web/test/image-drawer.test.tsx (chỉ đọc theo từ khoá)
  - apps/server/src/api/menu-routes.ts (route category, ảnh category, Pixabay proxy; đọc theo từ khoá)
  - apps/web/src/lib/admin.ts (chỉ phần Pixabay/ảnh category/AI fill category)
  - packages/ui/src/components.tsx dòng 43-44 (mặc định `type="button"` của `Button`; nằm ngoài snapshot, chỉ đọc một dòng để xác nhận)
- **Skimmed only**: apps/web/src/components/ingredients-view.tsx và routes/_staff.m6.tsx (cùng mẫu `ImageField` trong `<form>`), apps/web/src/components/dish-form-screen.tsx, apps/server/src/pixabay.ts, apps/server/src/ai/index.ts, apps/web/src/components (còn lại), apps/web/src/lib (còn lại), apps/server/src (còn lại), apps/web/test và apps/server/test (danh sách tệp)
- **Left out**: apps/web/.turbo/, apps/server/.turbo/, node_modules, apps/web/dist (build output, không mở); .claude/, aidlc/ (cài đặt AI-DLC, không quét)

### Packages Found
- apps/web — app — TypeScript/React (TanStack Start) — giao diện khách, phục vụ, bếp, quản lý
- apps/server — app — TypeScript/Bun (Elysia) — API, SSE, ảnh upload, host web build

### Build System
- **Type**: Bun workspaces + Turborepo; Vite cho web
- **Config Files**: apps/web/package.json, apps/web/vite.config.ts, apps/web/tsconfig.json, apps/server/package.json, apps/server/tsconfig.json
- **Build Dependencies**: apps/web -> @app/contracts, @app/ui; apps/server -> @app/core, @app/db, @app/contracts

### APIs Discovered
- REST Elysia — apps/server/src/api/menu-routes.ts — route category: `GET|POST /admin/categories`, `PATCH|DELETE /admin/categories/{categoryId}`, `PUT|DELETE /admin/categories/{categoryId}/image` (dòng 55-100, 329-372)
- REST Elysia — apps/server/src/api/menu-routes.ts — Pixabay proxy: `GET /admin/images/pixabay`, `POST /admin/images/pixabay/import` (dòng 418-470)
- Client — apps/web/src/lib/admin.ts — `setCategoryImage`, `clearCategoryImage`, `searchPixabay`, `importPixabay`, `aiFillCategory` (dòng 84-105)

### Frameworks & Libraries
- vaul ^1.1.2 — bọc Drawer (apps/web/src/components/drawer.tsx), render qua `DrawerPrimitive.Portal`
- embla-carousel-react ^8.6.0 — carousel ảnh món (không liên quan lỗi)
- React 19 — React tree và sự kiện tổng hợp (synthetic event) đi xuyên Portal

### Test Coverage
- **Test Directories**: apps/web/test, apps/server/test (gồm e2e/)
- **Test Frameworks**: `bun test`; test UI dùng `renderToStaticMarkup` + `expect(html).toContain(...)`
- **Coverage Config**: absent (chủ ý của team). Không có test tương tác (click/submit) cho form danh mục, nên lỗi lan sự kiện không bị bắt (m4.test.tsx, menu-admin-tabs.test.tsx chỉ kiểm markup tĩnh)

### Code Quality Indicators
- **Linting**: Biome (biome.json ở gốc), `tsc --noEmit` strict
- **CI/CD**: không có; cổng cục bộ `bun run verify`
- **Documentation**: comment đầu tệp và docblock rõ ràng; README ngoài phạm vi quét

### Technical Debt Signals
- `ImageField` (render `ImageDrawer` kèm `<form>` bên trong Pixabay panel) nằm TRONG `<form>` của danh mục và của nguyên liệu: apps/web/src/components/image-field.tsx:86-95 được dùng tại menu-admin-view.tsx:404-410 (bên trong `<form>` dòng 357-426) và ingredients-view.tsx:209 (bên trong `<form>` dòng 176).
- Màn sửa món đặt `ImageDrawer` NGOÀI `<form>` (dish-form-view.tsx:326-327), nên không dính lỗi này; đây là mẫu đúng để theo.
- `MenuAdminView` giữ `tab` bằng `useState("categories")` (menu-admin-view.tsx:94) và luôn render form danh mục trong `TabPanel` categories (dòng 355-427); không có trạng thái "form đang mở".
- `menu-admin-tabs.test.tsx:75-83` khoá hành vi cũ (Categories chọn đầu tiên); sẽ cần cập nhật có chủ đích.

## Handoff Summary
- **Intent-relevant finding**: GIẢ THUYẾT NGUYÊN NHÂN GỐC form danh mục bị xoá trắng sau khi chọn ảnh Pixabay (độ tin cậy cao, chưa chạy lại để tái hiện vì quét chỉ đọc):
  1. Form danh mục là `<form onSubmit={onSubmitCategory}>` (menu-admin-view.tsx:357) và `ImageField` (dòng 404) nằm bên trong nó. `ImageField` render `ImageDrawer` (image-field.tsx:86); `DrawerContent` dùng `DrawerPrimitive.Portal` (drawer.tsx:37), tức DOM nằm ngoài form nhưng React tree vẫn nằm trong form.
  2. Bên trong drawer, `PixabayPanel` có `<form onSubmit={e => { e.preventDefault(); void run(1); }}>` riêng (image-drawer.tsx:276-282) kèm nút `type="submit"` "Search" (dòng 291-298). Sự kiện `submit` của React nổi bọt (bubble) qua Portal theo React tree lên `<form>` ngoài, nên `onSubmitCategory` bị gọi (cả khi bấm Search lẫn Enter trong ô tìm kiếm). Handler trong form trong chỉ `preventDefault`, không `stopPropagation`.
  3. `submitCategory` (_staff.m4.tsx:66-88) chạy `run(...)`: PATCH/POST danh mục, `applySingleImage`, rồi `resetCategoryForm()` khi thành công (dòng 87, định nghĩa dòng 57-64) xoá `name`, `description`, `editing`, `editingImage`, `image`. Kết quả: mọi trường trống, và danh mục được lưu/tạo ngoài ý muốn (với tên rỗng sẽ lỗi validation `name`, khi đó cũng `setErrors` làm lộ lỗi).
  4. Các nút `Button` của `@app/ui` mặc định `type="button"` (packages/ui/src/components.tsx:43), nên chỉ `<form>` lồng trong `PixabayPanel` là đường kích hoạt; nút "Add selected" (image-drawer.tsx:362-369) không submit.
  Hướng sửa khả dĩ cho Code Generation (không thực hiện ở stage này): (a) hạ `ImageDrawer`/`ImageField` ra khỏi `<form>` theo mẫu dish-form-view.tsx:326, hoặc (b) thêm `e.stopPropagation()` trong `onSubmit` của form Pixabay, hoặc (c) đổi `<form>` Pixabay thành div + nút `type="button"` và xử lý Enter bằng `onKeyDown`. Cùng lỗi tiềm ẩn ở ingredients-view.tsx:176-209.
  Yêu cầu giao diện: tab chính của M4 đang mặc định `categories` (menu-admin-view.tsx:94, `Tabs` dòng 345-354, tab đầu danh sách dòng 351) cần đổi sang `dishes`; form danh mục hiển thị vô điều kiện trong `TabPanel` (dòng 356-427) cần chuyển sang hiển thị có điều kiện, mở bằng nút "Add category" (chưa có) hoặc icon sửa (`onEditCategory`, _staff.m4.tsx:139-147), đóng sau khi lưu (`resetCategoryForm`, _staff.m4.tsx:57-64, 87) hoặc huỷ. Cần thêm trạng thái "form mở" ở `MenuAdminScreen` (hoặc `MenuAdminView`).
- **Risks / follow-up**: (1) Test hiện chỉ render tĩnh nên không phát hiện lỗi; test hồi quy cần mô phỏng submit lồng nhau hoặc kiểm cấu trúc (drawer không nằm trong form). (2) `m4.test.tsx` và `menu-admin-tabs.test.tsx` khoá hành vi cũ (Categories mở sẵn, form luôn hiện, `editingCategory` null vẫn render form) và `data-testid` `m4-category-form|name|description|save|cancel|ai`, `m4-category-image-field`; cần cập nhật có chủ ý. (3) `MenuAdminView` truyền `suggestedQuery={categoryName}`; `PixabayPanel` chỉ lấy `suggestedQuery` làm giá trị khởi tạo `useState` (image-drawer.tsx:238). (4) Chưa kiểm lại packages/* (ngoài snapshot lần này).
