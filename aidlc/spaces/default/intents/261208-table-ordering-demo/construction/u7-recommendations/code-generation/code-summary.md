# Tóm tắt Code Generation - u7-recommendations

Kết quả: cả 5 bước của kế hoạch đã xong và đã tick. `bun run verify` (biome + tsc + test + build + scan-secrets) xanh: 765 test pass, 0 fail, 103 file (U7 thêm 58 test, không test cũ nào bị sửa).

## Các file

**Contracts**: `packages/contracts/src/schemas.ts` (`MostOrderedSchema`, `TogetherSuggestionSchema`), `test/u7-contracts.test.ts`.

**Core**: `packages/core/src/ordering/index.ts` (thân `orderedQuantities`, `coOccurrence`); `recommendations/index.ts` (lớp `Recommendations`: `mostOrdered`, `mostOrderedWithSource`, `together`; hằng `WINDOW_DAYS`, `MOST_ORDERED_LIMIT`, `TOGETHER_LIMIT`, `MIN_SUPPORT`, `CACHE_TTL_MS`); `index.ts` (đăng ký `core.recommendations`); `demo-setup/recommendations-sample.ts` (lịch sử mẫu 44 ngày).

**Server**: `apps/server/src/config.ts` (`recommendationsEnabled` từ `RECOMMENDATIONS_ENABLED`, mặc định bật, giá trị lạ bị từ chối chỉ nêu tên biến); `api/routes.ts` (hai route đọc `auth: "any"`, log `recommend.most_ordered` và `recommend.together`); `server.ts` (dòng khởi động `config.recommendations`); `.env.example`, `scripts/public-env.txt`.

**Web**: `lib/recommendations.ts` (`useMostOrdered`, `useTogether`, `suggestedForYou`, `dishesFor`, `fetchSafely`); `components/suggestions.tsx` (`SuggestionCard`, `SuggestedStrip`, `TogetherBlock`); `dish-card.tsx` (nhãn Most Ordered); `menu-screen.tsx` (dòng "Suggested for you" chỉ khi không tìm kiếm và nhóm "All"); `cart-view.tsx` (prop `suggestions`), `cart-panel.tsx` (khối together, Add, prop `menuDishes`); `waiter/StaffOrdering.tsx` (`StaffCart`); `routes/_guest.c3.tsx`.

**Scripts**: `seed.ts` (`--sample-orders` thêm lịch sử gợi ý), `demo.ts` (in trạng thái công tắc), `load-demo.ts` (gọi hai route trong kịch bản).

## Quyết định chính

- Không thêm bảng, cột, migration hay thư viện. Đã đo NFR2.29 ở quy mô phóng to (200 món, khoảng 10,000 dòng `order_item` trải 45 ngày, 10% Cancelled): `most-ordered` p95 khoảng 4 ms (mọi lần đều trượt bộ đệm), `together` p95 khoảng 3 ms, trúng bộ đệm p95 trong 20 ms. Vì vậy chỉ mục `order(created_at)` không cần thêm (NFR8.18).
- `Ordering` đọc `item_progress` bằng SQL thô (`db.all(sql...)`) chứ không import bảng, vì quy tắc biome "một khối chỉ chạm bảng của mình" cấm import `@app/db/schema/kitchen-workflow` trong `ordering/`; không nới cấu hình lint. Truy vấn dùng tham số ràng buộc của drizzle.
- `together` của phiên đã đóng trả 200 rỗng; công tắc tắt vẫn kiểm phiên (id sai trả 404) để công tắc không che lỗi. Nhóm cache của Most Ordered chỉ giữ một khóa, tính theo `Clock` tiêm vào.
- Hai route GET không đi qua nhánh `write` nên `opLog` của pipeline không dùng được; log ghi trực tiếp bằng `services.logger.info` với `requestId`, `count`, `cached` hoặc `source`, không ghi id món hay nội dung giỏ. Không đổi `pipeline.ts`.
- C3 lấy tên và giá từ menu đã tải: `CartPanel` nhận prop `menuDishes` (route C3 và `StaffCart` tự gọi `useLiveMenu`, C1w lấy từ `MenuScreen`), nên C1w không tải menu hai lần.
- `useMostOrdered` đặt khóa effect là `max(1, guest.loads)`: lần snapshot đầu không gọi lại, các snapshot sau mới tải lại (đúng với `shouldReloadForSnapshot`) mà không cần ref trong render.

## Test

- Contracts 3, config 4, core `recommendations` 15 + `ordering-stats` 9 + `recommendations-sample` 3, route 10, web `u7-ui` 11 (cùng `no-raw-html` vẫn xanh), perf 3 (NFR2.29, NFR6.39 50 lời gọi liên tiếp, NFR2.30/2.31 đếm truy vấn bằng spy).
- Toàn bộ chạy trong `bun run verify`: 765 pass, 0 fail.

## Test không chạy

- `scripts/load-demo.ts` (NFR8.1 phần 60 thiết bị, NFR2.34 phần `latency-report`): cần server thật và tài khoản seed, chạy tay; đánh dấu Deferred trong traceability. `bun run seed -- --sample-orders` cũng chưa chạy trên DB thật (chỉ có test với DB trong bộ nhớ).
- NFR2.32 (C1 không chậm hơn 100 ms) và NFR2.33 (`useTogether` chậm 300 ms, gộp thay đổi, bỏ kết quả cũ): test web chỉ dùng `renderToStaticMarkup`, không có DOM hay hook runner nên chưa chạy hook; logic thuần (`suggestedForYou`, `fetchSafely`, `reloadKey`, `dishesFor`) đã có test. Cần kiểm tay trên điện thoại.
- Context7 không gọi (API dùng đã có sẵn trong mã U1–U5).

## Sai lệch so với kế hoạch

- Dữ liệu mẫu nằm ở `core/demo-setup/recommendations-sample.ts` và được gọi từ `seed --sample-orders` (cùng cách U5), không nhồi vào `demo.ts`; `demo.ts` chỉ in trạng thái công tắc, `load-demo.ts` gọi hai route. Có thêm test `recommendations-sample.test.ts` ngoài danh sách của kế hoạch.
- Thêm một test perf cho NFR6.39 (50 lời gọi liên tiếp); khối kế hoạch ghi 2 test perf, thực tế 3.
- Thêm `StaffCart` trong `StaffOrdering.tsx` để chế độ nhân viên đặt hộ cũng có khối together (kế hoạch chỉ nêu "menu và giỏ").
- Quy ước file tools: bước 1 dùng heredoc `cat >>` một lần để thêm hai schema vào cuối `schemas.ts`; nội dung kiểm bằng typecheck và test. Lệnh `aidlc engine sensor-traceability` ghi nhầm skeleton vào thư mục `u5-kitchen-waiter/aidlc/...` (do thư mục làm việc), đã chuyển về đúng chỗ và xoá thư mục thừa.
- Không commit, theo yêu cầu.
