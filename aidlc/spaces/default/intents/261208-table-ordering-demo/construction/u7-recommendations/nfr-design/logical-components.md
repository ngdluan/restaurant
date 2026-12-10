# Thành phần logic — U7 `u7-recommendations`

## Thành phần U7 thêm hoặc đổi

| Thành phần | Vị trí | Việc |
|---|---|---|
| `Recommendations` (`mostOrdered`, `together`, hằng số `WINDOW_DAYS=30`, `MOST_ORDERED_LIMIT=5`, `TOGETHER_LIMIT=3`, `MIN_SUPPORT=2`, `CACHE_TTL_MS=60000`) | `packages/core/src/recommendations/index.ts` (đăng ký ở `Core`) | NFR2.29–NFR2.31, NFR4.17, NFR4.18, NFR12.3 |
| `Ordering.orderedQuantities`, `Ordering.coOccurrence` | `packages/core/src/ordering/index.ts` | NFR2.30, NFR6.40 |
| Hai route đọc | `apps/server/src/api/routes.ts` | NFR6.36, NFR6.37, NFR14.26 |
| `AppConfig.recommendationsEnabled` | `apps/server/src/config.ts`, `scripts/public-env.txt`, `.env.example` | NFR12.3, NFR7.8, NFR14.29 |
| `MostOrderedSchema`, `TogetherSuggestionSchema` | `packages/contracts/src/schemas.ts` | NFR6.38, NFR12.2 |
| `lib/recommendations.ts` (`useMostOrdered`, `useTogether`, `suggestedForYou`, `fetchSafely`) | `apps/web/src/lib/` | NFR2.32, NFR2.33, NFR12.2, NFR3.7 |
| `SuggestedStrip`, `TogetherBlock`, `SuggestionCard`; `DishCard` (thuộc tính `mostOrdered`) | `apps/web/src/components/` | NFR9.6, NFR10.6 |
| Dữ liệu mẫu | `scripts/{demo,load-demo}.ts` | NFR8.17 |

## Điểm tích hợp với mã U1 đến U5

- `menuCatalog.listOnSale` (U3) cung cấp món đang bán, `bestPick`, `soldOut`; `sharedCart.getCart` (U4) cung cấp giỏ; `read()`, `defineRoute`, `opLog` (U1) dùng nguyên.
- `Ordering` đọc bảng `item_progress` để lọc Cancelled; không gọi hàm ghi của KitchenWorkflow.
- `useLiveMenu`, `useGuest`, `api()`, `useAsync` (U1, U4) dùng chung; thêm món vào giỏ qua `POST /sessions/{id}/cart/lines` có sẵn.
- Không đổi pipeline ghi, `emit`, kênh SSE, `rate-limit.ts` hay mã lỗi.

## Giao diện, nền tảng, tiền và thời gian (NFR9.6, NFR10.6, NFR11.6, NFR13.6)

Nút ≥ 44 px, nhãn là chữ, `aria-label` và `role="status"`; Safari iOS 17+, Chrome Android 13+; `formatMoney()`; cửa sổ UTC theo `Clock`.

## Phạm vi ảnh hưởng

Thêm hai route, một khối lõi, hai hàm đọc, một biến công khai và các thành phần web; không đổi lược đồ (mặc định), chữ ký hay sự kiện đã có. Các Unit khác không phải sửa mã. U8 (trợ lý AI) độc lập và không dùng khối này.
