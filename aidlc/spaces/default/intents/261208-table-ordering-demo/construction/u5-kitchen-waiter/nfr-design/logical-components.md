# Thành phần logic — U5 `u5-kitchen-waiter`

## Thành phần U5 thêm hoặc đổi

| Thành phần | Vị trí | Việc |
|---|---|---|
| `KitchenWorkflow.revert`, `remake`, thân `decideCancel` | `packages/core/src/kitchen-workflow/index.ts` | NFR4.12, NFR4.13, NFR6.29, NFR6.30 |
| `transition` (hook `to = New`, `remakeCount`) | cùng file | NFR4.15 |
| `board` (nhánh Take away) | cùng file | NFR2.26, NFR5.5 |
| Ba route `revert`, `remake`, `decision` | `apps/server/src/api/routes.ts` | NFR2.22, NFR14.22 |
| Khóa tốc độ `item-status` | `apps/server/src/api/rate-limit.ts` | NFR6.32 |
| `BODY_LIMITS`, `CancelDecisionBody` | `packages/contracts/src/{index,schemas}.ts` | NFR6.31 |
| `KitchenBoard`, `TicketCard`, `ItemRow`, `ItemMenu`, `DecisionDialog` | `apps/web/src/components/kitchen/`, `_staff.k1.tsx` | NFR2.25, NFR9.5, NFR10.5 |
| `ServiceScreen` và tab, `SessionDetail`, `OrderingForBar` | `apps/web/src/components/waiter/`, `_staff.w1.tsx`, C1/C3 chế độ nhân viên | NFR2.27, NFR9.5 |
| `@dnd-kit/core` | `apps/web/package.json` | NFR7.7, NFR11.5 |
| Dữ liệu mẫu | `scripts/{demo,load-demo}.ts` | NFR8.15 |

## Điểm tích hợp với mã U1 đến U4

- `transition`, `closeCancelRequest`, `toView`, `emit`, `writeTx`, `runIdempotent` dùng nguyên.
- `requestCancel`, `withdrawCancel` (U4) và `cancelItem` (U1) gọi từ W1, không viết lại.
- `setAvailability` (U3) gọi từ W1 qua `PATCH /dishes/{id}/availability`.
- `mergeItem`, `regroup`, `useRealtime` (U1, U4) dùng chung cho K1 và W1.
- `rate-limit.ts` (U4) thêm một khóa; `GET /menu` và `GET /tables` không đổi.

## Giao diện, nền tảng, tiền và thời gian (NFR9.5, NFR10.5, NFR11.5, NFR13.5)

Chữ 20 px/24 px, nút ≥ 44 px; kéo thả có bàn phím và nút thay thế, `aria-live`; hộp xác nhận `<dialog>`; cột Served cắt 00:00 UTC+7 bằng `vnDayStart`; `formatMoney()` ở chi tiết phiên.

## Phạm vi ảnh hưởng

Không đổi lược đồ, mã lỗi, sự kiện SSE hay chữ ký đã có; thêm route, hàm, hook và một dependency web. Các Unit khác không phải sửa mã; U6 gọi `closeCancelRequest` như đã thỏa thuận.
