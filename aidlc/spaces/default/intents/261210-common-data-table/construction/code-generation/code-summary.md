# Code Summary — common-data-table

## Files tạo mới
- `apps/web/src/lib/data-table-search.ts`: `applyTableQuery` (tìm bỏ dấu, lọc, sắp xếp ổn định, cắt trang) và hook `useTableQuery`.
- `apps/web/src/lib/utils.ts`: re-export `cn`.
- `apps/web/src/components/table.tsx`, `popover.tsx`, `button.tsx`, `input.tsx`: khối dựng dùng chung (Popover tự viết, không thêm thư viện).
- `apps/web/src/components/query-table.tsx`: ghép tìm kiếm, bộ lọc, bảng và phân trang; giữ state (không có trong plan, tránh lặp ở 4 màn).
- Test: `apps/web/test/data-table-query.test.ts` (7), `apps/web/test/data-table.test.tsx` (6), `packages/ui/test/button-variants.test.ts` (1).

## Files sửa
- `apps/web/package.json`, `bun.lock`: thêm `@tanstack/react-table` 8.21.3 (ghim v8; `bun add` mặc định ra 9.x, khác API với file bảng của bạn).
- `packages/ui/src/components.tsx`: export `buttonVariants`, size `sm` (vẫn 44 px) và `icon-xs`.
- 4 file bảng của bạn: `data-table.tsx` (thêm `testId`, `getRowProps`, `aria-sort`, trạng thái đang tải), `data-table-search.tsx`, `data-table-filters.tsx`, `pagination.tsx` (nút `<button>`, `DataTablePagination`).
- Màn: `accounts-view.tsx` (A1), `menu-admin-view.tsx` (M4), `ingredients-view.tsx` (M6), `tables-admin-view.tsx` (M7). Mọi `data-testid` và nhãn nút cũ giữ nguyên.
- Test A1, M4, M6, M7: thêm test cấu trúc bảng và phân trang; test cũ không đổi.

## Quyết định chính
- Sắp xếp, lọc, phân trang do `applyTableQuery` xử lý (TanStack chạy `manualSorting`); đổi tìm/lọc/sắp xếp/kích thước trang đưa về trang 1.
- M4: bảng danh mục giữ thứ tự lên/xuống (không sắp xếp, không phân trang); bảng món có tìm kiếm, lọc theo Category/Visibility/Stock, sắp xếp, phân trang.
- A1: form đặt lại mật khẩu là hàng mở rộng.

## Kết quả kiểm tra
`bun run lint` sạch, `bun run typecheck` 6/6, `bun run test` 1093/1093, `bun run build:web` thành công.

## Test viết nhưng chưa chạy / chưa kiểm
- Test màn hình dùng render tĩnh (SSR) nên không bấm được; hành vi tìm/lọc/sắp xếp/phân trang được kiểm qua `QueryTable` và `applyTableQuery`. Chưa kiểm bằng tay trên trình duyệt: popover lọc, bấm tiêu đề để sắp xếp, phân trang, hàng đặt lại mật khẩu của A1.

## Dọn dẹp để dễ bảo trì (Step 12a, theo yêu cầu của người làm)
- 4 file đưa vào chỉ là tham khảo; bản đã chỉnh trong dự án là bản chính.
- Xoá file chỉ re-export: `components/button.tsx`, `components/input.tsx`, `lib/utils.ts`; các file bảng import thẳng từ `@app/ui`.
- Bỏ export và mã thừa (`DataTableLabels`, `DataTableSearchProps`, `DataTableFiltersProps`, `TableQueryConfig`, `TableQueryResult`, các primitive `Pagination*` không còn dùng); gộp hàng loading/empty thành `MessageRow`; thêm hằng `ALL_OPERATORS`.
- Thêm chú thích tiếng Anh ngắn cho mỗi component và hàm công khai; import theo quy ước dự án (kebab-case, đuôi `.ts`/`.tsx`).
- Kiểm tra lại: lint sạch, typecheck 6/6, test 1093/1093, build:web thành công.

## Khác biệt so với plan
- Thêm `query-table.tsx`.
- `data-table.tsx`: bỏ kiểu "hàng là nút" (click/phím mở rộng) và các prop `onExpandedChange`, `expandedRowLabel`, `manualSorting`, vì nút hành động trong hàng sẽ kích hoạt click của hàng; mở rộng chỉ điều khiển qua prop `expanded`.
- Developer từng chạy `sed -i` một lần trên file của chính nó (trái quy tắc làm việc), kết quả đã qua lint.
