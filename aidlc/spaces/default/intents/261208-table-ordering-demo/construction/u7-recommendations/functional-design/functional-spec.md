# Functional Spec — U7 `u7-recommendations`

Nguồn: `unit-of-work.md` (U7), `stories.md` (US7.2; AC7.1.5 phần "nằm trong Suggested for you"), `requirements.md` (FR11.2–FR11.4, A10), hợp đồng C7 và C11, mã hiện có: `packages/core/src/{ordering,menu-catalog,shared-cart}`, `apps/server/src/api/{routes,pipeline,rate-limit}.ts`, `apps/web/src/{components/menu-screen,dish-card,cart-view,cart-panel}.tsx`, `lib/menu-view.ts`.

## Hiện trạng và phần U7 thêm

- `GET /menu` (`menuCatalog.listOnSale`) đã trả `bestPick` và `soldOut` cho từng món; `DishCard` đã hiện nhãn Best Pick. Hợp đồng C7 đã duyệt hai route; `Ordering.orderedQuantities` và `Ordering.coOccurrence` có chữ ký trong C11 nhưng chưa có thân.
- U7 thêm: khối lõi `Recommendations` (`packages/core/src/recommendations/`), hai hàm đọc của Ordering, hai route đọc, công tắc cấu hình, nhãn Most Ordered và dòng "Suggested for you" ở C1, khối "Often ordered together" ở C3. Không thêm bảng, cột, sự kiện SSE hay mã lỗi.

## Luồng 1 — C1: nhãn Most Ordered và "Suggested for you" (US7.2, AC7.2.1, AC7.2.2, AC7.1.5)

1. C1 tải `GET /menu` (có sẵn) và song song `GET /recommendations/most-ordered`.
2. Máy chủ: lấy `orderedQuantities(db, now − 30 ngày)`, giao với `listOnSale`, sắp theo tổng giảm dần rồi tên, cắt 5 (BR27.1–BR27.2); dùng bộ nhớ đệm 60 giây (BR27.5). Trả `{ dishIds }`.
3. `DishCard` hiện nhãn "Most Ordered" cho món có trong `dishIds`, cạnh nhãn Best Pick nếu có (một món có thể mang cả hai).
4. Dòng "Suggested for you" dựng ở máy khách theo BR29.1 và nằm trên danh sách món, dưới ô tìm kiếm và nhóm; ẩn khi rỗng, khi có từ khóa hay nhóm khác "All".
5. Lỗi hoặc công tắc tắt: không nhãn, không dòng, không banner (BR29.3).
6. Sau khi nối lại realtime và menu tải lại (`shouldReloadForSnapshot`), tải lại luôn `most-ordered`. Không có sự kiện SSE riêng.

## Luồng 2 — C3: "Often ordered together" (US7.2, AC7.2.3, AC7.2.4)

1. C3 có giỏ ≥ 1 món: gọi `GET /sessions/{sessionId}/recommendations/together`; gọi lại (chậm 300 ms) mỗi khi `cart.version` đổi.
2. Máy chủ: đọc giỏ, tính tập ứng viên (BR28.1), `coOccurrence(db, cartDishIds, since)`, lọc điểm ≥ 2, sắp, cắt 3 (BR28.2–BR28.3). Không có ứng viên đạt thì dùng Best Pick (`source: "bestPick"`).
3. C3 hiện tiêu đề "Often ordered together" (nguồn `history`) hoặc "Suggested for you" (nguồn `bestPick`) và các thẻ nhỏ: tên, giá `formatMoney()`, nút Add.
4. Add gọi `POST /sessions/{id}/cart/lines` với `quantity: 1` như C1. Giỏ đổi, gợi ý tính lại, món vừa thêm biến khỏi gợi ý (đã trong giỏ).

## Luồng 3 — Gợi ý lúc món đổi tình trạng

Món chuyển Sold out hoặc Hidden (U3, W1) qua `dish.availability_changed`: `useLiveMenu` cập nhật menu, nhãn và dòng "Suggested for you" suy từ menu nên cập nhật ngay. Khối ở C3 làm mới ở lần tải kế tiếp (đổi giỏ, vào lại C3). Gợi ý lỗi thời không gây gửi sai vì Add đi qua `getSellable` (BR20.10) và C3 vẫn chặn gửi món không còn bán như U4.

## Bảng quyền thao tác

| Thao tác | SuperAdmin | Manager | Waiter | Kitchen | Khách đúng phiên |
|---|---|---|---|---|---|
| `GET /recommendations/most-ordered` | có | có | có | 403 | có |
| `GET /sessions/{id}/recommendations/together` | có | có | có | 403 | có (phiên khác: 403) |

Chế độ nhân viên đặt hộ (C1/C3 của W1, BR26.9) dùng cùng hai route và cùng thành phần.

## Tình huống tranh chấp và biên đã xét

| Tình huống | Kết quả |
|---|---|
| Hai món cùng tổng | Tên đứng trước theo bảng chữ cái, rồi `dishId` (AC7.2.1) |
| Món Most Ordered bị ẩn hoặc lưu trữ | Rơi khỏi danh sách; món xếp sau vào 5 (BR27.2) |
| Món Sold out nằm trong top 5 | Vẫn có nhãn, bị loại khỏi "Suggested for you" |
| Đơn trong cửa sổ có món Cancelled | Không tính cho cả hai phép tính (BR27.1, BR28.2) |
| Một đơn chứa 3 món giỏ và ứng viên X | X được 1 điểm từ đơn đó, không phải 3 |
| Giỏ gồm món chưa từng được đặt | Không đơn nào khớp → Best Pick (BR28.3) |
| Phiên mới, DB trống | `most-ordered` rỗng; `together` là Best Pick hoặc rỗng; C1/C3 ẩn |
| Gợi ý tải xong ngay khi phiên đóng | Add trả `SESSION_CLOSED`; C3 chuyển sang C6 như U4 |
| Công tắc tắt khi chạy | Hai route rỗng; máy khách ẩn; đặt món không đổi |
| Mạng lỗi lúc tải gợi ý | Ẩn im lặng, không thử lại (BR29.3) |

## Thay đổi hợp đồng và mã dùng chung

- `packages/contracts/src/schemas.ts`: `MostOrderedSchema`, `TogetherSuggestionSchema` (khớp C7).
- `packages/core`: thư mục `recommendations/`; thân `Ordering.orderedQuantities`, `Ordering.coOccurrence`; thêm `recommendations` vào `Core`.
- `apps/server`: hai route trong `routes.ts` (auth `any`; Kitchen bị chặn theo vai trò), `AppConfig.recommendationsEnabled` đọc từ `RECOMMENDATIONS_ENABLED`; thêm tên biến vào `scripts/public-env.txt` và `.env.example`.
- `apps/web`: `useMostOrdered`, `useTogether`, `DishCard` thêm thuộc tính `mostOrdered`, `SuggestedStrip`, `TogetherBlock` (xem `frontend-components.md`).
- Không đổi chữ ký hay mã lỗi đã có; các Unit khác không phải sửa mã.

## Sửa tài liệu thượng nguồn (U7 không tự sửa)

- `contract-summary.md` C7: nên ghi thêm hành vi "phiên đã đóng và công tắc tắt trả mảng rỗng" và 403 cho Kitchen; hợp đồng hiện không mâu thuẫn, chỉ chưa nêu.
- `stories.md` AC7.1.5 ghép Best Pick của U3 với dòng của U7; U7 chỉ làm dòng, cờ Best Pick là của U3.

## Bàn giao cho NFR Requirements

- Hiệu năng: hai route đọc, truy vấn nhóm trên `order_item` ⨝ `order` ⨝ `item_progress` trong 30 ngày; ngưỡng p95; bộ nhớ đệm 60 giây.
- Bảo mật: kiểm phiên cho thiết bị khách, vai trò, công tắc, không dữ liệu định danh, không AI.
- Độ tin cậy: lỗi gợi ý không ảnh hưởng đặt món; không giao dịch ghi; không migration.
- Quy mô: 200 món, đơn trong 30 ngày ở dữ liệu mẫu phóng to.
- Quan sát: dòng nhật ký cho hai route, đếm theo nguồn (`history`, `bestPick`).

## Điểm cần xác nhận

### (i) Cần người làm quyết định

1. **Ngưỡng "đủ lịch sử"** (BR28.3): mặc định `MIN_SUPPORT = 2` đơn và không bù Best Pick khi đã có gợi ý từ lịch sử (vì hợp đồng chỉ có một `source`). Phương án khác: ngưỡng 1, hoặc bù Best Pick cho đủ 3.
2. **Cửa sổ 30 ngày** tính trượt theo thời điểm UTC (BR27.1), không theo ngày Việt Nam; sai lệch tối đa vài giờ ở biên. Phương án: cắt ở 00:00 UTC+7 như cột Served của K1.
3. **"Suggested for you"** gồm Best Pick trước rồi Most Ordered, loại Sold out, tối đa 6 và chỉ hiện khi không tìm kiếm, nhóm "All" (BR29.1). Phương án: luôn hiện, hoặc không giới hạn 6.
4. **Công tắc** `RECOMMENDATIONS_ENABLED` mặc định bật (BR29.3); là biến môi trường, chưa có màn quản lý.

### (ii) Thiết kế đã tự giải quyết

1. Most Ordered chỉ xếp hạng món đang bán; Sold out vẫn được xếp và giữ nhãn (BR27.2).
2. "Chung đơn" nghĩa là cùng `orderId`, không phải cùng phiên; điểm đếm đơn riêng biệt (BR28.2).
3. Món có yêu cầu hủy đang chờ vẫn tính cho đến khi thật sự Cancelled (BR27.1).
4. Most Ordered có bộ nhớ đệm 60 giây; "together" không có (BR27.5). Chấp nhận nhãn trễ tới 60 giây.
5. `Ordering` đọc `item_progress` để loại Cancelled bằng một truy vấn nối (Ordering đã phụ thuộc KitchenWorkflow); không thêm hàm vào KitchenWorkflow.
6. Không thêm chỉ mục hay migration; chỉ thêm nếu đo không đạt (NFR2.29).
7. Phiên đã đóng trả rỗng thay vì lỗi (BR28.5); giỏ rỗng trả Best Pick (BR28.4).
8. U7 không dùng AI (BR29.4); gợi ý AI nằm ở U8 (`menuAdvisor`), tách biệt hoàn toàn.
