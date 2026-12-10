# Code Summary: Nút hành động dùng icon

## Files created

- `packages/ui/src/icon-button.tsx`: `IconButton` dựng trên `Button`. `label` bắt buộc, đặt `aria-label` và `title`. Chỉ icon dùng `size="icon"` (44px); `showLabel` hiển thị icon kèm chữ. Icon 18px, `aria-hidden`. Variant mặc định là `ghost`.
- `packages/ui/src/action-icons.ts`: `ACTION_ICONS` (15 hành động, icon và nhãn mặc định) và kiểu `ActionName`.
- `packages/ui/test/icon-button.test.tsx`: 4 test.

## Files modified

- `packages/ui/package.json`, `bun.lock`: thêm `lucide-react` 1.89.0.
- `packages/ui/src/index.ts`: xuất `IconButton` và `ACTION_ICONS`.
- `apps/web/src/components/`: `accounts-view.tsx` (lock, unlock, reset password), `ingredients-view.tsx` (edit, delete), `menu-admin-view.tsx` (sold out, hide, edit, delete, và nút danh mục move up/down, rename, delete), `tables-admin-view.tsx` (edit, delete), `orders-view.tsx` và `waiter/SessionDetail.tsx` (Cancel và Mark served chỉ icon; Request cancel và Withdraw cancel request dùng icon kèm chữ).
- Test cập nhật: `a1`, `m4`, `m6`, `m7`, `w1`, `u4-ui` (mỗi file thêm 1 test về `aria-label` và `title`; `m4` AC1.4.4 khẳng định theo `aria-label`).

## Key decisions

- Nhãn của nút chỉ icon kèm tên dòng (ví dụ `Edit Beef Pho`) để người dùng đọc màn hình phân biệt được; giữ nhãn `Cancel <dish>` sẵn có.
- Nút bật/tắt Sold out và Hide giữ `aria-pressed`; icon và nhãn đổi theo trạng thái.
- Mọi `data-testid` được giữ nguyên.
- Nút chính của form và hộp thoại (Add, Save, Cancel, Keep, Confirm) giữ chữ (FR5.1, Step 15).

## Test coverage

- 10 test mới; bộ test chạy từ gốc: `bun test packages/ui apps/web` cho 315 pass, 0 fail (trước thay đổi: 305 pass). Biome và `tsc --noEmit` cho `packages/ui` và `apps/web` đều sạch.
- Team không đặt mức phủ tối thiểu.

## Tests written but not run

Không có.

## Deviations from the plan

- Thêm nút Rename và Delete của danh mục trong `menu-admin-view.tsx` (hành động cấp dòng, ngoài Edit/Delete món đã nêu trong plan).
- `packages/ui` không có `react-dom`, nên `icon-button.test.tsx` gọi trực tiếp `IconButton` và kiểm tra props của element (cùng cách `field.test.tsx` làm).

## Known gaps

- `waiter/ReadyList.tsx` vẫn còn nút chữ "Mark served" (`w1-serve-*`), nằm ngoài plan, nên chưa nhất quán với `SessionDetail`.
- Chưa kiểm tra bằng mắt trong app thật; test chỉ render tĩnh.
