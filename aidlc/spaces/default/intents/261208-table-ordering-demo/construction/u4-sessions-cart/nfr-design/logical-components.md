# Thành phần logic — U4 `u4-sessions-cart`

## Thành phần U4 thêm hoặc đổi

| Thành phần | Vị trí | Việc |
|---|---|---|
| `RateLimiter` | `apps/server/src/api/rate-limit.ts` (mới) | Cửa sổ cố định theo khóa; ApiLayer gọi trước `write` (NFR6.26) |
| Route giỏ và gửi đơn | `apps/server/src/api/routes.ts`; hàm miền `packages/core/src/shared-cart/index.ts` | Thêm, sửa, xóa dòng, gửi có so `version` (NFR2.16, NFR4.9) |
| Yêu cầu hủy | `packages/core/src/kitchen-workflow/index.ts` (`requestCancel`, `withdrawCancel`, `closeCancelRequest`) | NFR4.10; `decideCancel` vẫn của U5 |
| Join | `packages/core/src/table-sessions/index.ts`; `onReplay` của `POST /join` | Tranh chấp, nhận lại thiết bị, chuyển phiên (NFR4.11, NFR6.27) |
| Bảng `cancel_request` | `packages/db` (schema và migration) | NFR14.17 |
| `mergeItem` | `apps/web/src/realtime/merge.ts` | So cặp (version, cancelRevision) (NFR3.4) |
| Giao diện | `apps/web`: C3 đầy đủ, C4 đầy đủ, C7, C1w, C6, huy hiệu M1 | NFR9.4, NFR10.4, NFR2.20 |
| `BODY_LIMITS`, mã lỗi | `packages/contracts/src/{index,errors}.ts` | NFR6.25 |

## Điểm tích hợp với mã U1 đến U3

- `runIdempotent`, `writeTx`, `emit` của U1 dùng nguyên.
- `transition` của U1 nhận thêm hook `closeCancelRequest("expired")` khi sang Served.
- `GET /tables` của U2 nhận thêm `pendingCancelRequests`.
- `GET /menu` của U3 không đổi; tìm món ở máy khách.

## Giao diện, nền tảng, tiền và thời gian (NFR9.4, NFR10.4, NFR11.4, NFR13.4)

Nút ≥ 44 px; hộp xác nhận `<dialog>` gốc; cờ "Cancel requested" và huy hiệu M1 có chữ; tổng giỏ qua `formatMoney()`; test render có `data-testid`.

## Phạm vi ảnh hưởng

Có thay đổi hợp đồng tương thích (thêm tham số tùy chọn `note?`, hàm `withdrawCancel`, mã lỗi); các Unit khác không phải sửa mã.
