## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web (src/components: accounts-view, ingredients-view, menu-admin-view, tables-admin-view, data-table, query-table, table, pagination, cart-view, orders-view, waiter/SessionList, kitchen/KitchenItemCard, kitchen/ItemMenu; test/a1, m4, m6, m7)
  - packages/ui (src/components.tsx; test/button-variants.test.ts)
- **Skimmed only**: apps/web/src/routes, apps/web/src/lib, apps/web/test (các tệp còn lại)
- **Left out**: node_modules, dist, cache; AI-DLC install (.claude/, aidlc/)

### Packages Found
- apps/web — app — TypeScript/React 19 (TanStack Start) — giao diện khách và nhân viên
- packages/ui — lib — TypeScript (cva + tailwind-merge) — Button, Card, Badge, Input...

### Build System
- **Type**: Bun workspaces + Turborepo; Vite (apps/web)
- **Config Files**: package.json, turbo.json, biome.json, apps/web/vite.config.ts
- **Build Dependencies**: apps/web -> @app/ui, @app/contracts

### APIs Discovered
- Không thuộc phạm vi intent (thay đổi chỉ ở UI); web gọi REST `/api` qua lib/api.ts.

### Frameworks & Libraries
- lucide-react — 1.89.0 (đã khai báo ở apps/web/package.json; đã dùng ở data-table, pagination, data-table-search, data-table-filters, KitchenItemCard)
- @tanstack/react-table — 8.21.3 — bảng
- class-variance-authority 0.7.1 — biến thể Button

### Test Coverage
- **Test Directories**: apps/web/test, packages/ui/test
- **Test Frameworks**: bun test (render tĩnh qua react-dom/server, kiểm HTML chứa chuỗi)
- **Coverage Config**: absent (chủ ý)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit`
- **CI/CD**: không có
- **Documentation**: comment đầu tệp; không có i18n lib, nhãn tiếng Anh cứng

### Technical Debt Signals
- Nút hành động dạng chữ trong cột "Actions": accounts-view.tsx (Lock, Unlock, Reset password), ingredients-view.tsx:82-95 (Edit, Delete), menu-admin-view.tsx:120-160 (danh mục: Move up/down "↑/↓" đã icon-size nhưng ký tự; Rename; Delete) và :227-260 (món: Sold out/Back in stock, Hide/Show, Edit, Delete), tables-admin-view.tsx:111-120 (Edit, Delete).
- Ngoài bảng: orders-view.tsx (Cancel, Request cancel, Approve/Reject), cart-view.tsx (-, +, Remove), waiter/SessionList (menu `...` Order for guest...), ItemMenu (`..`).
- `buttonVariants` được export từ @app/ui; Button có size `icon` (w-11, min-h-11) và `icon-xs`; chưa có tooltip primitive; mẫu icon-only có sẵn ở KitchenItemCard (`size="icon"`, `aria-label`, `title`, icon `aria-hidden`, `h-5 w-5`).

## Handoff Summary
- **Intent-relevant finding**: lucide-react 1.89.0 đã là phụ thuộc (apps/web/package.json:17) và Button đã có `size="icon"`; bảng quản trị có 4 view với nút chữ ở cột Actions (accounts-view, ingredients-view, menu-admin-view x2 bảng, tables-admin-view). Mẫu chuẩn để theo: KitchenItemCard.tsx (nút icon + aria-label + title + data-testid giữ nguyên).
- **Risks / follow-up**: test m4.test.tsx:88 khẳng định văn bản `>Sold out<` (nút toggle) và m4.test.tsx:109 "Delete Beef Pho?" là tiêu đề hộp thoại (không phải nút); phần lớn test khoá bằng `data-testid`, nên giữ testid. Nút icon `size="icon"` rộng 44 px (NFR9.1) làm cột Actions rộng hơn; Move up/down hiện dùng ký tự ↑/↓ (thay bằng ArrowUp/ArrowDown). Cần `aria-label` có tên hàng và `title` cho mọi nút icon (WCAG); toggle dùng `aria-pressed` phải giữ.
