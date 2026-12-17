## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - packages/ui/src/field.tsx
  - packages/ui/src/theme.css
  - apps/web/src/styles.css
  - apps/web/src/components/guest-header.tsx
  - apps/web/src/components/waiter/InviteQrDialog.tsx
  - apps/web/src/components/invite-view.tsx
  - apps/web/src/components/drawer.tsx
  - apps/web/test/guest-header.test.tsx
  - packages/ui/test/
- **Skimmed only** (đọc vài dòng quanh vị trí `fixed`/`z-*`/`Dialog`): apps/web/src/routes/_guest.tsx, apps/web/src/components/menu-screen.tsx, apps/web/src/components/assistant/ (AssistantFab, AssistantPanel), các nơi dùng `Dialog` (cart-view, orders-view, checkout, waiter, kitchen, menu-admin-view, session-expired-dialog).
- **Left out**: node_modules, dist, cache, thư mục workspace AI-DLC (.claude/, aidlc/...).

### Packages Found
- apps/web — app — TypeScript/React (TanStack Router, Tailwind v4) — giao diện khách và nhân viên
- packages/ui — lib — TypeScript/React — `Button`, `Card`, `Dialog`, `Field`, theme.css

### Build System
- **Type**: Bun workspaces; Tailwind v4 quét cả `packages/ui/src` (`@source` trong styles.css)
- **Config Files**: package.json, biome.json, tsconfig
- **Build Dependencies**: apps/web -> @app/ui, @app/contracts

### APIs Discovered
- Không liên quan lỗi này (lỗi thuần giao diện). Popup gọi `POST /sessions/{id}/join-codes`, không đổi.

### Frameworks & Libraries
- react, tailwindcss v4 (`h-fit`, `max-h-[90vh]`, có `dvh`), vaul (Drawer), qrcode (QR 256 px) — Dialog là thẻ `<dialog open>` gốc, không phải thư viện.

### Test Coverage
- **Test Directories**: apps/web/test, packages/ui/test
- **Test Frameworks**: bun test, `renderToStaticMarkup`, gọi hàm thành phần không có DOM
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict, lệnh cục bộ `bun run verify`
- **CI/CD**: không có
- **Documentation**: JSDoc đầu `Dialog` ghi rõ "pinned to the viewport"; không nhắc chiều cao tối đa

### Technical Debt Signals
- `Dialog` (field.tsx:111) dùng `max-h-[90vh]`: đơn vị `vh` trên trình duyệt di động là viewport LỚN (khi thanh địa chỉ đã ẩn), lớn hơn vùng nhìn thấy thật; `overflow-auto` nhờ đó không bao giờ kích hoạt khi nội dung cao hơn vùng nhìn thấy nhưng thấp hơn 90vh.
- `Dialog` không có handler bấm nền (không `showModal()`, không có `::backdrop`, không `onClick` ở thẻ ngoài): trên cảm ứng chỉ có nút Close để đóng; Escape không tồn tại trên điện thoại.
- `GuestHeader` bọc `InviteQrDialog` bên trong `<header className="sticky top-0 z-10">` (guest-header.tsx:42, 70-72). `sticky` kèm `z-10` tạo stacking context, nên `z-50` của dialog chỉ có tác dụng TRONG ngữ cảnh z-10 của header, không phải trên toàn trang.
- Phần tử `fixed` cùng cấp hoặc cao hơn nằm NGOÀI header: thanh điều hướng khách `fixed bottom-0 z-10` (_guest.tsx:66, sau header trong DOM nên vẽ đè lên), nút "xem giỏ" `fixed bottom-16 z-10` (menu-screen.tsx:243), `AssistantFab` `fixed bottom-32 z-20` (AssistantFab.tsx:26), `AssistantPanel` `fixed z-30` (AssistantPanel.tsx:54). Chúng đè lên phần dưới của dialog, chính là chỗ nút Close.
- Chiều cao nội dung popup khoảng 700 px (ước tính từ class): padding dialog 40 + tiêu đề 40 + Card (padding 32 + dòng "Scan to join" 28 + QR 256 + khối mã ngắn ~60 + khối liên kết ~68 + đếm ngược 28 + nút "New code" ~40 + khoảng cách ~60) + hàng Close ~52. Vùng nhìn thấy của điện thoại thường 550-700 px, nên không vừa; nút Close ở đáy nên nằm ngoài tầm với.
- `Drawer` (drawer.tsx:42) cũng `max-h-[90vh]` cùng lỗi đơn vị; `AssistantPanel` `max-h-[80vh]` không có `overflow` (cùng nhóm lỗi nhưng không thuộc phạm vi popup này).
- `body:has(dialog[open]) { overflow: hidden }` (theme.css:23) khoá cuộn trang; cùng với việc dialog không cuộn nội bộ thì không còn đường nào để kéo nội dung vào tầm nhìn.
- Không có test nào về chiều cao tối đa, đơn vị `dvh`, vị trí dialog trong DOM hay đóng bằng nền (field.test.tsx chỉ kiểm tra có `fixed`, `inset-0` và Escape).

## Handoff Summary
- **Intent-relevant finding**: Nguyên nhân gốc XÁC NHẬN một phần, bổ sung hai nguyên nhân giả thuyết chưa nêu. (1) Kích thước: `Dialog` giới hạn `max-h-[90vh]` + `h-fit` (field.tsx:111) với `vh` là viewport lớn trên di động; popup mời cao ~700 px (invite-view.tsx: QR 256 px, mã ngắn, liên kết, đếm ngược, nút New code, cộng tiêu đề và hàng Close ở InviteQrDialog.tsx:85-89) nên vừa vượt vùng nhìn thấy mà chưa chạm 90vh, `overflow-auto` không bật, hộp tràn ra khỏi khung `fixed inset-0` và bị cắt ở trên/dưới; không cuộn được vì body bị khoá. (2) Xếp lớp: dialog được dựng trong `<header sticky z-10>` (guest-header.tsx:42, 70-72) nên bị kẹt trong stacking context z-10 của header; thanh điều hướng đáy z-10 (_guest.tsx:66), nút giỏ z-10, FAB trợ lý z-20 vẽ đè lên đáy dialog và lên nút Close. (3) Không có cách đóng khác trên cảm ứng: không bấm nền, Escape chỉ có bàn phím. Giả thuyết "mở không modal (`open`)" xác nhận là thật nhưng không phải nguyên nhân cắt; nó làm mất `::backdrop` và việc bấm nền để đóng. Giả thuyết containing block do header: bác bỏ (header không có transform/filter nên `fixed` vẫn theo viewport); thứ header gây ra là stacking context.
- **Thành phần bị ảnh hưởng**: `Dialog` (packages/ui/src/field.tsx) và mọi nơi dùng: InviteQrDialog (guest + waiter), ConfirmCheckoutDialog, cart-view (2), orders-view (2), OrderingForBar, SessionDetail (2), SoldOutDialog, DecisionDialog (kitchen), menu-admin-view, session-expired-dialog; `GuestHeader` (vị trí dựng popup); `Drawer` (drawer.tsx, `max-h-[90vh]`), `AssistantPanel` (`max-h-[80vh]`). Mặc dù cùng lỗi đơn vị, chỉ InviteQrDialog đủ cao và nằm trong ngữ cảnh z-10 nên lỗi lộ ra ở đó.
- **Risks / follow-up**: Hướng sửa phải giữ: `data-testid` (`w1-invite-dialog`, `w1-invite-close`, `c7-*`, `guest-label`, `guest-menu-share`), Escape -> `onDismiss`, `id="dialog-title"`, test field.test.tsx (class có `fixed` và `inset-0`). Sửa gợi ý: `max-h-[90dvh]` (hoặc `calc(100dvh-2rem)`) kèm `overflow-y-auto` để Close luôn cuộn tới được, và/hoặc Close ở vị trí cố định (sticky đáy hay đưa lên đầu); đưa dialog ra khỏi header (render qua portal hay đặt cạnh header trong GuestLayout) để thoát z-10; thêm bấm nền để đóng. Phần sửa ở `Dialog` chung ảnh hưởng mọi dialog khác nên cần chạy lại test của chúng. Nếu hộp kiểu `<dialog>` mở bằng `showModal()` thì tự có top layer và `::backdrop`, nhưng đổi hành vi focus-trap và test dùng `renderToStaticMarkup`; cần cân nhắc. Chưa đo bằng thiết bị thật: số ~700 px là ước tính từ class.
