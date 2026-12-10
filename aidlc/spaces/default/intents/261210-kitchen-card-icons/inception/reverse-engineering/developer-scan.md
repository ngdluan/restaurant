## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/kitchen/KitchenItemCard.tsx
  - apps/web/src/components/kitchen/ItemMenu.tsx
  - apps/web/src/components/kitchen/StatusIconBadge.tsx
  - apps/web/src/components/kitchen/KitchenBoard.tsx (phần đầu: cột, `ColumnView`, `KitchenBoardView`, kéo thả)
  - apps/web/src/lib/kitchen.ts
- **Skimmed only**: phần còn lại của apps/web/src (routes, realtime, các component khác, lib khác) ở mức tên thư mục/tệp; packages/ui/src (chỉ `Button`, `Badge`); apps/web/test (chỉ grep nhãn nút); apps/web/package.json.
- **Left out**: node_modules, build output, `.claude/`, `aidlc/` (trừ store codekb cũ).

### Packages Found
- apps/web — app — TypeScript/React — giao diện TanStack Start; thư mục kitchen có 5 tệp (KitchenBoard, KitchenItemCard, ItemMenu, StatusIconBadge, DecisionDialog).
- packages/ui — lib — `Button`, `Badge` dùng chung.

### Build System
- **Type**: Bun workspaces + Vite 8.4.2
- **Config Files**: apps/web/package.json, vite.config.ts
- **Build Dependencies**: apps/web -> @app/contracts, @app/ui

### APIs Discovered
- Không đổi: `POST /items/{id}/advance|revert|remake` qua `sendItemCommand` (lib/kitchen.ts).

### Frameworks & Libraries
- React 19.3.1, @dnd-kit/core 6.3.1, Tailwind 4.3.5. **`lucide-react` chưa có** trong apps/web/package.json và không có trong node_modules (cần thêm khi cài đặt).

### Test Coverage
- **Test Directories**: apps/web/test (k1.test.tsx, kitchen-card.test.tsx, u5-merge.test.ts, w1.test.tsx, kitchen-flat.test.ts, ...)
- **Test Frameworks**: bun test, render SSR ra chuỗi HTML
- **Coverage Config**: không đặt ngưỡng (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json gốc), `tsc --noEmit` strict
- **CI/CD**: không có
- **Documentation**: comment đầu hàm kèm mã FR/BR

### Technical Debt Signals
- Icon trong repo là SVG tự viết (`StatusIconBadge` LOOK.icon, `PhotoPlaceholder`); chưa có thư viện icon.
- `ADVANCE_LABEL`/`BACK_LABEL` (lib/kitchen.ts) là chuỗi chữ dùng chung cho K1 và W1 (`ItemMenu`).

## Handoff Summary
- **Intent-relevant finding**: Thẻ món K1 (KitchenItemCard.tsx dòng ~185-225) vẽ nút theo thứ tự: nút bước kế `next` (`ADVANCE_LABEL`, ví dụ "-> cooking") rồi `extras` từ `itemMenuFor` (revert "Ready <-" hoặc "Cooking <-", rồi "Remake"), tất cả là `Button` chữ. Cột đi trái sang phải New -> Cooking -> Ready -> Served (`NEXT_COLUMN`, KITCHEN_COLUMNS), nên Back phải nằm bên trái, bước kế bên phải, Remake đặt riêng; hiện thứ tự ngược (advance trước, revert sau). Nhãn nằm ở `ADVANCE_LABEL`, `BACK_LABEL`, `itemMenuFor` (lib/kitchen.ts:28-50), trả `MenuEntry {kind,label}`; `ItemMenu.tsx` (W1) cũng dùng `itemMenuFor`. Kéo thả và nút giữ nguyên (NFR10.5: nút là phương án thay thế bàn phím), nên nút icon cần `aria-label` và `title`.
- **Risks / follow-up**: (1) Test khoá nhãn chữ: kitchen-card.test.tsx:163 (`-&gt; Served`, `Cooking &lt;-`, `Remake`), u5-merge.test.ts:129-131 (nhãn `itemMenuFor`), k1.test.tsx:120-124, w1.test.tsx:183,195-207 (W1 dùng `ItemMenu`/`itemMenuFor`): đổi nhãn phải giữ W1 hoặc cập nhật test. (2) `data-testid` `k1-advance-*`, `k1-revert-*`, `k1-remake-*` phải giữ. (3) Cần thêm phụ thuộc `lucide-react` vào apps/web/package.json (chưa có, chưa kiểm phiên bản). (4) `no-raw-html.test.ts` tồn tại, nên kiểm tra nó với SVG. (5) Cột Rejected/readOnly và thẻ khoá (Approve/Reject) không có nút bước; không đổi.
