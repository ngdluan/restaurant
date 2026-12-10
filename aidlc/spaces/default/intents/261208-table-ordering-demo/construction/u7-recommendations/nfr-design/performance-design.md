# Thiết kế hiệu năng — U7 `u7-recommendations`

Nguồn: `performance-requirements.md` của U7 (NFR2.29–NFR2.34), nền của U1–U5 (NFR2.1–NFR2.4, NFR2.10). Mã đã đọc: `packages/core/src/ordering/index.ts`, `menu-catalog/index.ts`, `apps/server/src/api/routes.ts`, `apps/web/src/lib/menu-view.ts`.

## 1. Truy vấn Most Ordered (NFR2.29, NFR2.30)

Một truy vấn: `SELECT oi.dish_id, SUM(oi.quantity) FROM order_item oi JOIN "order" o ON o.order_id = oi.order_id JOIN item_progress p ON p.order_item_id = oi.order_item_id WHERE o.created_at >= :since AND p.status <> 'Cancelled' GROUP BY oi.dish_id`. Khóa nối đều là khóa chính hoặc chỉ mục `order_item_order`; bộ lọc `created_at` quét `order` (nhỏ ở quy mô demo). Kết quả giao với `listOnSale` trong bộ nhớ, sắp theo (tổng giảm dần, `nameKey`, `dishId`), cắt 5. Tổng cộng ba truy vấn (hai của `listOnSale` cộng một đọc nguyên liệu, như NFR2.10) cộng truy vấn nhóm; không N+1.

## 2. Truy vấn "together" (NFR2.29, NFR2.30)

Tự nối `order_item a` với `order_item b` theo `order_id`, `a.dish_id IN (:cartDishIds)`, `b.dish_id NOT IN (:cartDishIds)`, nối `order` (cửa sổ) và `item_progress` hai lần (a và b chưa Cancelled), `GROUP BY b.dish_id` với `COUNT(DISTINCT a.order_id)`, `HAVING >= 2`. Một truy vấn bất kể giỏ có bao nhiêu dòng. Số `cartDishIds` ≤ vài chục; danh sách `IN` có tham số ràng buộc (NFR6.40). Lọc món Sold out, Hidden, archived ở bộ nhớ bằng `listOnSale`. Nếu số ứng viên bằng 0 thì đọc Best Pick từ cùng kết quả `listOnSale`, không truy vấn thêm.

## 3. Bộ nhớ đệm (NFR2.31)

`mostOrdered` giữ `{ ids, expiresAt }` trong thân `Recommendations`, `expiresAt = clock.now() + 60 s`. Lần gọi trong hạn trả ngay mà không chạm cơ sở dữ liệu. Không đệm `together` vì phụ thuộc giỏ và cần tươi theo thay đổi giỏ. Công tắc tắt thì không tính, không đệm.

## 4. Chỉ mục (NFR8.18)

Không thêm sẵn. Quy trình: chạy NFR2.29 ở Code Generation với `load-demo`; nếu p95 vượt 150 ms thì thêm chỉ mục `order(created_at)` bằng migration có sao lưu. Quyết định này đảo ngược được.

## 5. Máy khách không bị chặn (NFR2.32, NFR2.33)

`useMostOrdered` và `useTogether` chạy không đồng bộ, không nằm trong `Promise.all` với `GET /menu`; danh sách món vẽ khi menu tải xong, nhãn hiện sau. `useTogether` hủy yêu cầu cũ bằng `AbortController` và chậm 300 ms (bộ đếm thời gian dọn khi gỡ thành phần). Cả hai không đăng ký SSE.

## 6. Hồi quy (NFR2.34)

Sau khi thêm U7, chạy lại `bun run verify` và `latency-report` trên log `load-demo` để thấy các route U1–U5 không xấu đi; U7 không đổi `transition`, `board`, `emit` hay pipeline ghi.
