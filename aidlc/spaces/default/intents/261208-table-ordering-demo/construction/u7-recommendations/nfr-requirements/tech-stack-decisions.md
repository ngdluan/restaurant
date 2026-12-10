# Quyết định công nghệ — U7 `u7-recommendations`

Nguồn: stack đã chọn từ đầu, bảng quyết định của U1–U5; NFR7, NFR9–NFR13, NFR15 trong `requirements.md`; `functional-spec.md` và `rules.md` của U7.

U7 **không thêm thư viện nào**, ở cả máy chủ và web, và không thêm dịch vụ ngoài. Các lựa chọn là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Cách tính Most Ordered | Một truy vấn Drizzle `SUM(quantity) GROUP BY dish_id` nối `order`, `order_item`, `item_progress` (lọc `status <> 'Cancelled'`, `created_at >= since`) trong SQLite | Dữ liệu đã nằm ở đó; hiệu năng đủ ở quy mô NFR8; không cần máy học |
| Cách tính "hay đi cùng" | Truy vấn tự nối `order_item a ⨝ order_item b` theo `order_id`, `COUNT(DISTINCT order_id)`, lọc `HAVING count >= 2` | Đếm co-occurrence đơn giản, giải thích được, đúng FR11.4; không embedding (cột `dish.embedding` thuộc U8, không dùng) |
| Vị trí mã | Thư mục `packages/core/src/recommendations/`, hai hàm đọc `Ordering.orderedQuantities` và `Ordering.coOccurrence` theo C11 | Giữ ranh giới khối: Recommendations không sở hữu bảng, chỉ gọi Ordering và MenuCatalog |
| Bộ nhớ đệm | Biến trong tiến trình (một khóa, TTL 60 giây theo `Clock` tiêm vào), không Redis | Một tiến trình, một máy; mất khi khởi động lại là chấp nhận được |
| Route | `defineRoute` trong `apps/server/src/api/routes.ts`, `auth: "any"`, `read()` của ApiLayer | Cùng khuôn với `/menu`, `/history`; không thêm tầng nào |
| Công tắc | `AppConfig.recommendationsEnabled` từ `RECOMMENDATIONS_ENABLED` (mặc định `true`), liệt kê trong `scripts/public-env.txt` | Cùng cách `loadConfig` đọc biến công khai; không bí mật |
| Schema phản hồi | TypeBox trong `packages/contracts` (`MostOrderedSchema`, `TogetherSuggestionSchema`), kiểm ở máy khách | Một nguồn kiểu cho hai bên (NFR12.2) |
| Máy khách | `useAsync`/`api()` hiện có, hook `useMostOrdered`, `useTogether`, `Badge`, `Card`, `Button` của `@app/ui` | Không thêm dependency |
| Nhật ký | `opLog` và `logger` hiện có | NFR14.26 |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.6 | Nút Add trong gợi ý cao ≥ 44 px; người dùng chưa từng dùng thêm được một món gợi ý vào giỏ mà không cần hướng dẫn. | Kiểm tay trên điện thoại; test render |
| NFR10.6 | Nhãn "Most Ordered" là chữ có thể đọc, không chỉ màu; hai khối có `aria-label`, đọc được bằng bàn phím và trình đọc màn hình; thêm món thông báo qua `role="status"`. | Kiểm bàn phím trên C1, C3 |
| NFR11.6 | Hai khối đúng trên Safari iOS 17+ và Chrome Android 13+ ở cả bố cục hẹp và rộng (C1w, từ 768 px). | Chạy kịch bản NFR1 trên mỗi loại |
| NFR13.6 | Giá trong thẻ gợi ý dùng `formatMoney()` và số nguyên VND; cửa sổ 30 ngày dùng thời điểm UTC (`Clock`), không dùng số thực cho tiền hay đếm. | Xem lại mã; test với `Clock` giả |
| NFR15.2 | Test của U7 gia nhập `bun run verify`: tính Most Ordered (30 ngày, Cancelled, hòa), co-occurrence (một đơn nhiều món giỏ, ngưỡng 2, dự phòng Best Pick), ma trận vai trò, kiểm phiên, công tắc tắt, lỗi giả lập, test render C1 và C3. Không có mức phủ tối thiểu theo team.md. | `bun test` trong `verify` |
