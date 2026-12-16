# Code Summary: admin-page-layout

## Files created

- `apps/web/src/components/toolbar-row.tsx`: `ToolbarRow`, hàng công cụ một dòng (`flex flex-wrap items-center gap-2`) cho panel không có ô search.
- `apps/web/test/admin-toolbar.test.tsx`: 5 test.

## Files modified

- `apps/web/src/components/tabs.tsx`: thêm `TabList`; chỉ render trong panel đang chọn nên DOM luôn có một tablist; focus chuyển sang tab mới sau phím mũi tên/Home/End bằng effect.
- `apps/web/src/components/query-table.tsx`: prop `toolbarLead` đặt trước search/filter.
- `apps/web/src/components/tables-admin-view.tsx`, `apps/web/src/routes/_staff.m7.tsx`: form Table setup ẩn mặc định, nút `m7-add` mở form, Cancel hoặc lưu đóng form, icon sửa mở form với dữ liệu hàng; `max-w-6xl`.
- `apps/web/src/components/menu-admin-view.tsx`: `TabList` nằm trong hàng công cụ của từng panel; Add dish/Add category cùng hàng.
- `apps/web/src/components/ingredients-view.tsx`: `m6-add` vào `toolbarExtra`; bỏ hàng Add riêng; `max-w-6xl`.
- `apps/web/src/components/accounts-view.tsx`, `accounts-screen.tsx`, `apps/web/src/routes/_staff.m9.tsx`: `a1-add` vào `toolbarExtra`, `toolbarLead` cho `TabList`, panel Permissions dùng `ToolbarRow`; `max-w-6xl`.
- `apps/web/src/components/image-drawer.tsx`: thêm `TabList` vào hai panel để giữ hành vi sau khi tách `TabList` (ngoài kế hoạch).
- Test: `m7.test.tsx` (+5), `menu-admin-tabs.test.tsx` (+2), `m6.test.tsx` (+2), `a1.test.tsx` (+3).

## Key decisions

- Mỗi panel tự đặt `TabList` vào hàng công cụ của nó để tab, search và Add cùng một hàng mà không phải nâng state query của `QueryTable` lên cha.
- Danh sách tab Categories vẫn hiện khi form danh mục mở; chỉ nút Add ẩn.
- Không đổi API, schema hay hợp đồng dữ liệu.

## Test coverage

- Trước: `bun test apps/web/test` 362 pass, 0 fail. Sau: 379 pass, 0 fail (17 test mới, hơi vượt khoảng 5-15 của chiến lược Minimal).
- `bun run lint` thoát 0; `bun run typecheck` 6/6 thành công.

## Tests written but not executed

- Không có test nào viết mà không chạy. Không chạy test server/e2e vì thay đổi chỉ trong `apps/web`.
- Chưa kiểm tra bố cục trên trình duyệt thật; hành vi focus bằng phím mũi tên (effect) không được test vì `renderToStaticMarkup` không chạy effect.

## Deviations from the plan

- `image-drawer.tsx` được sửa dù không có trong danh sách "Touches" của kế hoạch.
- Thêm component dùng chung `toolbar-row.tsx` (kế hoạch cho phép).
