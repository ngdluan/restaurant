## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply** (đọc từ cây làm việc, nền d201fe6, có thay đổi chưa commit):
  - apps/web/src/components/tables-admin-view.tsx
  - apps/web/src/components/ingredients-view.tsx
  - apps/web/src/components/menu-admin-view.tsx
  - apps/web/src/components/accounts-view.tsx
  - apps/web/src/components/accounts-screen.tsx (đầu tệp)
  - apps/web/src/components/tabs.tsx
  - apps/web/src/components/query-table.tsx
  - apps/web/src/components/data-table-search.tsx
  - apps/web/src/routes/_staff.m7.tsx
  - apps/web/src/routes/_staff.m6.tsx (phần render)
  - apps/web/src/routes/_staff.m9.tsx
  - apps/web/test/m7.test.tsx, a1.test.tsx, m6.test.tsx, menu-admin-tabs.test.tsx (chỉ grep các `data-testid` liên quan)
- **Skimmed only**: apps/web/src/components/ (còn lại: data-table.tsx, data-table-filters.tsx, permissions-matrix-view.tsx, drawer.tsx, overflow-menu.tsx, image-field.tsx, dish-form-view.tsx...), apps/web/src/routes/ (còn lại), apps/web/src/lib/ (admin.ts, account-rules.ts, staff.ts, data-table-search.ts), apps/web/test/ (còn lại), apps/server, packages/*, scripts.
- **Left out**: node_modules, apps/web/dist, build output, `.claude/`, `aidlc/` (chỉ đọc codekb hiện có).

### Packages Found
- apps/web — app — TypeScript/React — giao diện TanStack Start; vùng quét: src/components, src/routes, src/lib
- @app/ui (packages/ui) — lib — TSX — Button, Card, Field, Input, Banner, IconButton (không quét)

### Build System
- **Type**: Bun workspaces + Turborepo (không đổi so với codekb)
- **Config Files**: package.json, turbo.json, biome.json (không đọc lại)
- **Build Dependencies**: apps/web -> @app/contracts, @app/ui

### APIs Discovered
- Không đọc phía server ở lần này; web gọi `adminApi.listTables/createTable/patchTable/deleteTable`, `listIngredients...`, `listAccounts/createAccount/patchAccount` (lib/admin.ts, shallow).

### Frameworks & Libraries
- React 19, @tanstack/react-table 8.21.3 (qua `DataTable`), lucide-react (icon `Search`, `X`), @app/ui (xem technology-stack.md)

### Test Coverage
- **Test Directories**: apps/web/test
- **Test Frameworks**: `bun test` + `renderToStaticMarkup` (markup tĩnh, khoá bằng `data-testid`)
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit`
- **CI/CD**: không có
- **Documentation**: comment đầu tệp gắn mã BR/AC/FR

### Technical Debt Signals
- Bố cục thanh công cụ lặp và không thống nhất ở bốn màn: tiêu đề h1, rồi (Tabs hoặc không), rồi hàng nút Add riêng (`flex items-center gap-3` + `ml-auto`), rồi `QueryTable` có thanh công cụ (search + filter) riêng nằm trong `QueryTable` — nên tab, search, nút Add nằm ba dòng khác nhau (xem Handoff Summary).
- `QueryTable` đã có prop `toolbarExtra` (query-table.tsx dòng 49-50, 111) nhưng KHÔNG nơi nào dùng (grep toàn src chỉ ra chính tệp này).
- `Tabs` (tabs.tsx dòng 47-83) hiển thị `inline-flex w-fit` tablist và bọc `children` trong `flex flex-col gap-3`: không có chỗ cắm hàng công cụ cùng dòng với tab.
- Tab "categories" của M4 tắt search (không `searchText`) nhưng vẫn có nút Add riêng; tab "dishes" có search + filter, `Add dish` điều hướng sang /m5.
- Màn Users (M9) lồng hai tầng: `Tabs` Users/Permissions ở `_staff.m9.tsx`, và bên trong tab Users `AccountsView embedded` lại có hàng nút Add + `QueryTable` (search + filter): hai hàng công cụ.
- Table setup (M7) là màn duy nhất còn form luôn hiện: `tables-admin-view.tsx` 141-186 là `Card > form` không có cờ `formOpen`; route `_staff.m7.tsx` không có state `formOpen`; `onCancel` chỉ hiện khi `editing`.

## Handoff Summary
- **Intent-relevant finding**:
  1. Table setup: `TablesAdminView` (tables-admin-view.tsx 141-186) luôn render form "Add table"; ingredients (`formOpen` + `onAdd`, ingredients-view.tsx 181-187, 188-250), accounts (`formOpen` + `onOpenForm`, accounts-view.tsx 210-297) và menu categories (`categoryFormOpen` + `onAddCategory`, menu-admin-view.tsx 362-368, 369-448) đã theo mẫu "nút Add mở form". Cần thêm `formOpen`/`onAdd` vào `TablesAdminView` và `TablesAdminScreen` (_staff.m7.tsx), đóng form sau lưu và Cancel, mở form khi bấm sửa (`onEdit`).
  2. Bố cục một hàng: ba thành phần nằm ba dòng riêng. Tab: `Tabs` (M4 menu-admin-view.tsx 351-482; M9 _staff.m9.tsx 34-51). Search (+ filter): hàng công cụ bên trong `QueryTable` (query-table.tsx 92-113, `flex flex-wrap items-center gap-2`, `DataTableSearch` `w-full sm:max-w-sm`). Nút Add: hàng riêng trong từng view (`flex items-center gap-3` + `Button className="ml-auto"`). `QueryTable.toolbarExtra` (không dùng) là chỗ cắm sẵn cho nút Add sau search/filter; còn thiếu chỗ cắm tab (Tabs bọc `children` trong cột riêng). Hướng thiết kế khả dĩ (cho các stage sau quyết): mở rộng `Tabs` hoặc thêm vùng "toolbar slot" cùng dòng với tablist; thêm prop kiểu `toolbarStart` vào `QueryTable` hoặc dùng `toolbarExtra` cho nút Add; làm một thành phần bố cục dùng chung (ví dụ `AdminToolbar`) cho M4/M6/M7/M9.
  3. Test hiện có khoá bằng `data-testid`: `m4-add-category`, `m4-add-dish`, `m4-tab-*`, `m6-add`, `m6-form`, `a1-add`, `a1-add-form`, `m9-tab-*`, `m7-form`, `m7-name`, `m7-save`, `m7-cancel`, `m7-edit-*`, `m7-delete-*`. `m7.test.tsx` (render mặc định không `formOpen`) kỳ vọng form hiện sẵn ("Add table", `m7-name-error`, "Edit table" với `editing`): cần cập nhật khi form chỉ mở theo yêu cầu (thêm prop `formOpen`). `m6.test.tsx` 100-104 và `a1.test.tsx` 119-129 là mẫu test "nút Add thay thế form".
- **Risks / follow-up**: `Tabs`/`TabPanel` giữ mọi panel trong DOM (inactive `hidden`) nên thanh công cụ trong panel thì nằm dưới tablist; đưa search/Add lên cùng dòng tab phải đổi theo tab đang chọn (M4: categories không search, dishes có search + filter; M9: tab Permissions không có search/Add). `QueryTable` giữ state query nội bộ; nếu tách thanh công cụ ra khỏi `QueryTable` phải nâng state (`useTableQuery`) lên hoặc truyền slot. Giữ nguyên `data-testid` và `aria-label` ("Search tables", "Search ingredients", "Search dishes", "Search accounts"), mục tiêu chạm `min-h-11`, và ràng buộc tablist `aria-label`. Không đổi API hay contracts. Tệp màn Users (`accounts-view.tsx`) có hai vỏ (`PageShell` cho A1, `EmbeddedShell` cho tab Users): hàng công cụ phải đúng ở cả hai.
