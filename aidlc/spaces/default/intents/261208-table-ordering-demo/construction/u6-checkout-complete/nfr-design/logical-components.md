# Thành phần logic — U6 `u6-checkout-complete`

## Thành phần U6 thêm hoặc đổi

| Thành phần | Vị trí | Việc |
|---|---|---|
| `Checkout.preview` (thêm `unservedItemIds`, `canConfirm` theo phiên mở) | `packages/core/src/checkout/index.ts` | NFR2.44, NFR2.46 |
| `Checkout.confirm` (kiểm quyết định, fingerprint + `expectedTotal`, `wait`, `try/catch` thành `CHECKOUT_FAILED`, ghi `itemDecisions`), `hooks.afterStep`, `hooks.onFailed` | `packages/core/src/checkout/index.ts` | NFR4.22, NFR4.25, NFR4.26, NFR6.52, NFR6.53 |
| `KitchenWorkflow.applyCheckoutDecisions` (C14: superseded, Take away, Cancel, lô `toView`) | `packages/core/src/kitchen-workflow/index.ts` | NFR2.45, NFR2.46, NFR4.22, NFR6.51 |
| Nối dây `applyCheckoutDecisions` vào `Checkout` (tiêm hàm, không xuất ra ApiLayer) | `packages/core/src/index.ts` | NFR6.51 |
| `CheckoutChoice`, `CheckoutDecision`, `CheckoutBodySchema` (`additionalProperties: false`, `maxItems: 200`), `CheckoutPreviewSchema.unservedItemIds`, câu `CHECKOUT_WAIT` | `packages/contracts/src/{schemas,errors}.ts` | NFR6.52, NFR6.53, NFR12.2 |
| Route checkout đọc thêm thân, `opLog.counts`, gán `hooks.onFailed` | `apps/server/src/api/{routes,pipeline}.ts`, `apps/server/src/*` | NFR14.36, NFR14.37 |
| `lib/checkout.ts` (`useCheckout`, `checkoutTotal`, `reconcileChoices`, `buildBody`) | `apps/web/src/lib/` | NFR2.48, NFR3.9, NFR13.8 |
| `CheckoutScreen` hai bước, `CheckoutItemsTable`, `UnservedChoices`, `ChoiceGroup`, `TotalBar`, `ConfirmCheckoutDialog`, `CheckoutDone` | `apps/web/src/routes/_staff.m3.$sessionId.tsx`, `apps/web/src/components/checkout/` | NFR9.8, NFR10.8, NFR11.8 |
| Dữ liệu mẫu checkout | `scripts/{demo,load-demo}.ts` | NFR8.27 |
| Test | `packages/core/test`, `apps/server/test` (`checkout-decisions`, `checkout-rollback`, `after-checkout-matrix`, `checkout-race`, `e2e/shift`), `apps/web/test` (`m3`) | NFR15.4, NFR5.8, NFR5.9, NFR4.23, NFR1.2 |

## Điểm tích hợp với mã U1 đến U8

- `TableSessions.closeSession` (U1) và hook `onSessionClosing` giữ nguyên; `closePendingForSession` (U4) thành đường phòng thủ.
- `closeCancelRequest` (U4/U5) được gọi với `"superseded"`; `ItemProgress.takeAway`, nhánh `takeAway` của `board` (U5) và nhãn TAKE AWAY của `ItemRow` được dùng nguyên.
- `Ordering.listSessionItems`, `checkoutTotal`, `fingerprint` (U1) dùng nguyên; M3 dùng `useRealtime`, `mergeItem`, `api()`, `useAsync` (U1, U4, U5).
- Trợ lý AI (U8) không có handle tới Checkout; bị chặn bằng `SESSION_CLOSED` sau checkout, không đổi.
- Không đổi chữ ký của `emit`, kênh SSE, `rate-limit.ts`, pipeline Idempotency, hay mã lỗi (ngoài câu của `CHECKOUT_WAIT`).

## Giao diện, nền tảng, tiền và thời gian (NFR9.8, NFR10.8, NFR11.8, NFR13.8)

Nút ≥ 44 px, nhóm `radiogroup`, chữ cho trạng thái, Chrome/Edge máy tính và 768 px; số nguyên VND, `formatMoney()`; `checkedOutAt` theo `Clock`, hiển thị giờ Việt Nam.

## Phạm vi ảnh hưởng

Thêm một hàm của KitchenWorkflow, mở rộng hai hàm của Checkout, hai schema, một khóa `opLog`, và viết lại một màn web. Không đổi lược đồ, sự kiện hay mã lỗi (ngoài một câu). Các Unit khác không phải sửa mã; U5 (KitchenWorkflow) nhận một hàm mới theo hợp đồng C14 mà U5 đã chừa.
