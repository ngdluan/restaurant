# Tóm tắt Code Generation

## File tạo/sửa

- `apps/web/src/components/image-form-layout.tsx` (mới): `ImageFormLayout`, lưới hai cột 1:3, xếp chồng trên màn nhỏ.
- `apps/web/src/components/image-field.tsx`: placeholder là nút bấm được khi chưa có ảnh; khi có ảnh, nút Change/Remove dạng icon phủ trên ảnh (hiện khi hover/focus, luôn hiện trên cảm ứng).
- `apps/web/src/components/menu-admin-view.tsx`: form Category có tiêu đề "Add category"/"Edit category", dùng bố cục hai cột, nhãn ô tên là "Name".
- `apps/web/src/components/ingredients-view.tsx`: form Ingredient dùng bố cục hai cột.
- `apps/web/test/image-form-layout.test.tsx` (mới, 5 test); `apps/web/test/m4.test.tsx` cập nhật hai assertion nhãn.

## Quyết định chính

- Dùng variant `pointer-coarse:` của Tailwind 4.3.5 để nút luôn hiện trên cảm ứng; thêm `focus-visible:opacity-100` và nền mờ để đọc được trên ảnh.
- Vùng chạm 44px đạt qua `IconButton` và placeholder `min-h-11`.
- `sizes` của ảnh đổi theo bố cục mới.
- Không đổi DB, contracts, API; không có migration.

## Kết quả test

- `bun run lint` xanh; `bun run typecheck` xanh.
- Lệnh theo phạm vi: 44 pass, 0 fail. `bun run test`: 1182 pass, 0 fail.

## Test viết nhưng chưa chạy ở bước này

Không có. Tuy nhiên test là markup tĩnh, nên hover/focus và bố cục thật trên trình duyệt chưa được kiểm chứng tự động.

## Sai lệch so với kế hoạch

Không sửa `menu-admin-tabs.test.tsx` và `m6.test.tsx` vì chúng vẫn xanh nguyên trạng.
