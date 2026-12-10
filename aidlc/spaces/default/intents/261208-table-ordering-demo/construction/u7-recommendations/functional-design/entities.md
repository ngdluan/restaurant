# Entities — U7 `u7-recommendations`

U7 thêm khối Recommendations: **chỉ đọc**, **không thêm bảng, không thêm cột, không migration**. Mọi số liệu suy từ dữ liệu có sẵn: `order`, `order_item` (Ordering, U1), `item_progress` (KitchenWorkflow, U1 đến U5) và `dish` (MenuCatalog, U3). Chủ sở hữu theo `components.md`: Recommendations không sở hữu thực thể nào (`entities: []`). Phạm vi lấy từ `unit-of-work.md` (U7), `stories.md` (US7.2, AC7.1.5), `requirements.md` (FR11.2–FR11.4) và hợp đồng C7 trong `contract-summary.md`.

```yaml
entities:
  - name: Recommendations
    owner: Recommendations
    description: Khối tính toán không lưu gì; mỗi lần gọi đọc lại dữ liệu hiện tại (có bộ nhớ đệm trong tiến trình cho Most Ordered, BR27.5).
    attributes: []
  - name: OrderItem (đọc)
    owner: Ordering
    description: Dòng đã đặt, chốt giá lúc đặt (U1). U7 chỉ đọc `dishId`, `quantity`, `orderId` và `order.createdAt`.
    attributes:
      - { name: dishId, type: id, required: true, constraints: "khóa nhóm cho cả hai phép tính" }
      - { name: quantity, type: integer, required: true, min: 1, constraints: "Most Ordered cộng số lượng, không đếm dòng (BR27.1)" }
      - { name: orderId, type: id, required: true, constraints: "'chung đơn' nghĩa là cùng orderId (BR28.2)" }
  - name: ItemProgress (đọc)
    owner: KitchenWorkflow
    description: U7 chỉ đọc `status` để loại món Cancelled (BR27.1, BR28.2). Món đang có yêu cầu hủy chờ vẫn tính, vì chưa Cancelled.
    attributes:
      - { name: status, type: enum, required: true, allowed: [New, Cooking, Ready, Served, Cancelled], constraints: "loại Cancelled" }
  - name: Dish (đọc)
    owner: MenuCatalog
    description: Qua `listOnSale` (U3): món không Hidden, không archived, nhóm không archived. `bestPick` và `soldOut` đọc từ đây.
    attributes:
      - { name: bestPick, type: boolean, required: true, constraints: "cờ do quản lý bật (U3); U7 chỉ đọc" }
      - { name: soldOut, type: boolean, required: true, constraints: "món Sold out không được gợi ý ở C3 và không vào 'Suggested for you' (BR28.1, BR29.1)" }
```

## Kiểu hợp đồng U7 thêm (`packages/contracts/src/schemas.ts`)

| Kiểu | Hình dạng | Dùng ở |
|---|---|---|
| `MostOrdered` | `{ dishIds: string[] }`, tối đa 5, thứ tự từ bán chạy nhất | `GET /recommendations/most-ordered` |
| `TogetherSuggestion` | `{ dishIds: string[], source: "history" \| "bestPick" }`, tối đa 3 | `GET /sessions/{sessionId}/recommendations/together` |

Không thêm mã lỗi mới, không thêm sự kiện SSE. Không thêm kênh realtime: gợi ý tính lúc đọc.

## Hàm liên khối (theo C11 trong `contract-summary.md`)

| Hàm | Chủ | Chữ ký (đã duyệt, U7 cài thân) |
|---|---|---|
| `Ordering.orderedQuantities` | Ordering | `(db, sinceUtc) -> { dishId, quantity }[]`, không tính Cancelled |
| `Ordering.coOccurrence` | Ordering | `(db, dishIds, sinceUtc) -> { dishId, count }[]`, `count` = số đơn riêng biệt chứa cả món đích và ít nhất một món trong `dishIds` |
| `Recommendations.mostOrdered` | Recommendations | `(db) -> string[]` |
| `Recommendations.together` | Recommendations | `(db, sessionId) -> TogetherSuggestion` |

Hai hàm của Ordering nằm ở U1 trong hợp đồng nhưng chưa có thân (U7 viết, đây là phần đọc thuần). Ordering đọc bảng `item_progress` chỉ để lọc Cancelled; việc này ghi ở mục "Điểm cần xác nhận" (ii).

## Trạng thái chỉ có ở máy khách (không lưu)

| Trạng thái | Nơi | Nghĩa |
|---|---|---|
| `mostOrderedIds` | C1 (`useMostOrdered`) | mảng id tải qua HTTP; lỗi hoặc rỗng thì không nhãn |
| `together` | C3 (`useTogether`) | `{ dishIds, source }`; tải lại khi `cart.version` đổi |

## Sơ đồ

```mermaid
flowchart LR
  C1[C1 Menu] -->|GET most-ordered| R[Recommendations]
  C3[C3 Cart] -->|GET together| R
  R -->|orderedQuantities, coOccurrence| O[Ordering]
  O -.đọc status.-> K[(item_progress)]
  R -->|listOnSale| M[MenuCatalog]
```

Văn bản thay thế: C1 và C3 gọi Recommendations; Recommendations hỏi Ordering số lượng và cặp món, hỏi MenuCatalog món đang bán.

## Migration của U7

Không có. Không thêm chỉ mục ở bước này; nếu đo ở NFR2.29 không đạt thì thêm chỉ mục `order(created_at)` ở Code Generation bằng migration có sao lưu (hoàn tác được).
