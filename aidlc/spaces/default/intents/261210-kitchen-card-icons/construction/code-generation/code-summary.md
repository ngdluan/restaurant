# Code summary — Kitchen card icon buttons

## Files created / modified

- `apps/web/package.json`, `bun.lock`: thêm `lucide-react` 1.89.0 (ghim chính xác).
- `apps/web/src/lib/kitchen.ts`: thêm `advanceAriaLabel`, `revertAriaLabel`, `REMAKE_ARIA_LABEL`. `ADVANCE_LABEL`, `BACK_LABEL`, `itemMenuFor` giữ nguyên.
- `apps/web/src/components/kitchen/KitchenItemCard.tsx`: nút theo thứ tự quay lại (ArrowLeft) → bước kế (ArrowRight) → Remake (RotateCcw), chỉ icon, có `aria-label` và `title`.
- `apps/web/test/kitchen-card.test.tsx`, `k1.test.tsx`, `u5-merge.test.ts`: cập nhật theo thứ tự và nhãn mới, thêm 2 test.

## Revision theo phản hồi ở bước Build and Test

- Màu nút theo trạng thái đích: nút quay lại và nút bước kế lấy màu của cột mà thẻ sẽ chuyển sang; Remake lấy màu Cooking (món làm lại quay về Cooking). Màu lấy từ cùng bảng với badge và chip giờ (`statusButtonClass` trong `StatusIconBadge.tsx`).
- Cụm nút chiếm 100% chiều ngang phần thông tin món bên phải và canh phải (`w-full ... justify-end`).
- `kitchen.ts`: export `BACK_COLUMN` và thêm `REMAKE_TARGET`.
- Thêm 1 test cho màu và bố cục trong `kitchen-card.test.tsx`; sau sửa: 64/64 test thẻ K1 và 1071/1071 toàn dự án đạt, `bun run verify` thoát mã 0.

## Key decisions

- Giữ `itemMenuFor`/`BACK_LABEL` vì `ItemMenu` (màn Waiter) vẫn dùng nhãn chữ.
- `data-testid`, trạng thái `disabled` khi `busy`, kích thước nút (cao 44px) và nút Approve/Reject không đổi.

## Test coverage

- `bun run lint`: pass. `bun run typecheck`: pass (6/6).
- Bốn file test K1 theo lệnh trong `unit-test-instructions.md`: 63 pass, 0 fail.
- `bun test apps/web/test`: 274 pass, 0 fail (29 file), gồm `no-raw-html.test.ts` giữ nguyên quy tắc.

## Tests written but not executed

Không có.

## Deviations

Không có so với kế hoạch.
