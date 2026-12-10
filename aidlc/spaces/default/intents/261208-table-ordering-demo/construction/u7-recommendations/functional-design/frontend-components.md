# Frontend Components — U7 `u7-recommendations`

Nguồn: `functional-spec.md` và `rules.md` (BR27–BR29), mã hiện có `apps/web/src/components/{menu-screen,dish-card,cart-view,cart-panel}.tsx`, `lib/{menu-view,api,hooks}.ts`, `routes/_guest.c1.tsx`, `_guest.c3.tsx`. Thêm một dòng nhỏ trên C1 và một khối trên C3; không có màn mới.

## Cây thành phần

```text
MenuScreen (C1, C1w, chế độ nhân viên)           [đổi]
├─ SuggestedStrip                                  [mới]  dòng "Suggested for you"
│   └─ SuggestionCard × ≤ 6                        [mới]
└─ DishCard (thêm thuộc tính mostOrdered)          [đổi]  nhãn "Most Ordered"
CartPanel → CartView (C3)                          [đổi]
└─ TogetherBlock                                   [mới]  "Often ordered together"
    └─ SuggestionCard × ≤ 3
lib/recommendations.ts                             [mới]  useMostOrdered, useTogether, suggestedForYou()
```

## Trạng thái và thao tác

| Thành phần | Trạng thái | Thao tác |
|---|---|---|
| `useMostOrdered()` | `ids: string[]` (rỗng khi lỗi, đang tải hoặc tắt) | gọi `GET /recommendations/most-ordered` một lần khi mở C1; tải lại khi `guest.loads` tăng (cùng điều kiện `shouldReloadForSnapshot` của menu) |
| `useTogether(sessionId, cartVersion)` | `{ dishIds, source }` hoặc `null` | gọi `GET .../recommendations/together`; chậm 300 ms sau mỗi lần `cart.version` đổi; bỏ kết quả của yêu cầu cũ về muộn |
| `suggestedForYou(menu, mostOrderedIds)` | hàm thuần | Best Pick theo tên, rồi Most Ordered theo hạng, bỏ trùng, bỏ Sold out, cắt 6 (BR29.1) |
| `SuggestionCard` | không | nút Add gọi `POST /sessions/{id}/cart/lines` `{ dishId, quantity: 1 }`; vô hiệu trong lúc gửi (theo `adding` của C1) |

Dữ liệu gợi ý ở C3 là danh sách id; tên, giá và Sold out lấy từ `useLiveMenu` (đã có), id không có trong menu thì bỏ qua. Khối không giữ bản sao tên món.

## Hiển thị theo trạng thái

| Trạng thái | C1 | C3 |
|---|---|---|
| Đang tải | không hiện gì (không khung chờ) | giữ khối cũ, không nhấp nháy |
| Có dữ liệu | nhãn và dòng như BR29.1 | khối với tiêu đề theo `source` |
| Rỗng, lỗi, công tắc tắt | ẩn nhãn và dòng, không banner | ẩn khối |
| Giỏ rỗng | không áp dụng | ẩn khối |

- Tiêu đề khối C3: `source = "history"` là "Often ordered together"; `source = "bestPick"` là "Suggested for you".
- Nhãn "Most Ordered" là `Badge` của `@app/ui` với tone khác tone Best Pick (tone cụ thể chọn ở Code Generation theo bộ tone hiện có); nhãn là chữ, không chỉ màu (NFR10).
- Chuỗi giao diện tiếng Anh (team.md); tiền bằng `formatMoney()`.

## Xử lý lỗi và ghép sự kiện

- Gợi ý không bao giờ hiện lỗi: bắt mọi lỗi và coi như rỗng (BR29.3). Không thử lại, không chặn vẽ giỏ hay nút Send.
- Lỗi của Add trong `SuggestionCard` hiện bằng cơ chế sẵn có (`message` của C1, `error` của C3); `SESSION_CLOSED` xử lý như hiện nay.
- Không đăng ký SSE mới. Thay đổi menu đến qua `useLiveMenu`; thay đổi giỏ đến qua `cart.changed` (U4) làm `cart.version` đổi, kích hoạt tải lại.
- Tên món vẽ bằng React (thoát ký tự tự động), không `dangerouslySetInnerHTML` (kiểm bởi `no-raw-html.test.ts`).

## Tích hợp API

| Hook | Route | Khi nào |
|---|---|---|
| `useMostOrdered` | `GET /recommendations/most-ordered` | mở C1; sau mỗi lần tải lại menu do snapshot |
| `useTogether` | `GET /sessions/{sessionId}/recommendations/together` | giỏ ≥ 1 món và `cart.version` đổi |
| `SuggestionCard` Add | `POST /sessions/{sessionId}/cart/lines` | người dùng bấm |

## Trợ năng và bố cục

- `SuggestedStrip` là `<section aria-label="Suggested for you">` với danh sách ngang cuộn được bằng bàn phím; nút cao ≥ 44 px (NFR9, NFR10).
- `TogetherBlock` là `<section aria-label="Often ordered together">` trong thẻ của C3, đặt trên thẻ tổng tiền và nút Send; trên màn rộng (C1w) nằm trong cột Cart.
- Nút Add có `aria-label="Add <tên món>"` như `DishCard`. Khi thêm xong, vùng `role="status"` của C1/C3 đọc "Added <tên> to the cart".

## Ngoài phạm vi của U7

Màn quản lý bật tắt gợi ý; trợ lý AI và thẻ `Confirm & add` (U8); sửa cờ Best Pick (U3); cấu hình cách tính Most Ordered (BL-08, đã từ chối); gợi ý trên C2.
