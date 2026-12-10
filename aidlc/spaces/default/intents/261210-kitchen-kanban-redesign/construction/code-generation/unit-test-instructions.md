# Unit Test Instructions — Kitchen Kanban redesign

## Framework

`bun test` (đã cấu hình sẵn ở repo gốc, script `test` trong `package.json`). Không thêm runner mới. Phương pháp test-after: sau khi cài đặt từng lớp, viết và chạy test của lớp đó.

## Lệnh chạy (từ thư mục gốc dự án)

Test mới và test đã cập nhật của công việc này:

```
bun test packages/core/test/kitchen-access.test.ts packages/core/test/kitchen-workflow.test.ts packages/core/test/kitchen-revert-remake.test.ts packages/core/test/kitchen-decide.test.ts packages/core/test/cancel-requests.test.ts apps/server/test/kitchen-access.test.ts apps/server/test/kitchen-routes.test.ts apps/server/test/kitchen-sse.test.ts apps/server/test/kitchen-cancel.test.ts apps/web/test/kitchen-flat.test.ts apps/web/test/kitchen-card.test.tsx apps/web/test/kitchen-access-view.test.tsx apps/web/test/k1.test.tsx apps/web/test/u5-merge.test.ts apps/web/test/realtime-merge.test.ts apps/web/test/w1.test.tsx
```

Theo từng lớp (chạy sau khi cài đặt lớp đó):

- Dữ liệu và repository: `bun test packages/db/test packages/core/test/kitchen-access.test.ts`
- Nghiệp vụ: `bun test packages/core/test/kitchen-access.test.ts packages/core/test/kitchen-workflow.test.ts packages/core/test/kitchen-revert-remake.test.ts packages/core/test/kitchen-decide.test.ts packages/core/test/cancel-requests.test.ts`
- API: `bun test apps/server/test/kitchen-access.test.ts apps/server/test/kitchen-routes.test.ts apps/server/test/kitchen-sse.test.ts apps/server/test/kitchen-cancel.test.ts`
- Giao diện: `bun test apps/web/test/kitchen-flat.test.ts apps/web/test/kitchen-card.test.tsx apps/web/test/kitchen-access-view.test.tsx apps/web/test/k1.test.tsx apps/web/test/u5-merge.test.ts apps/web/test/realtime-merge.test.ts apps/web/test/w1.test.tsx apps/web/test/a1.test.tsx apps/web/test/m8.test.tsx`

Cổng local trước mỗi commit (Build and Test chạy toàn bộ): `bun run lint`, `bun run typecheck`, `bun run test`.

## Mức phủ

Nhóm không đặt mức phủ tối thiểu. Test strategy Minimal: một test mỗi yêu cầu, ít nhất một test happy-path mỗi thành phần, khoảng 12–15 test mới. Bộ test hiện có phải giữ xanh, ngoại trừ các test khoá hành vi cũ (chỉ Kitchen thao tác, Waiter không đọc được bảng, Manager chỉ xem, nhóm theo ticket, "All →") sẽ được cập nhật theo yêu cầu mới.

## Mocking và dữ liệu thử

- Dùng helper và fixtures có sẵn: `apps/server/test/helpers.ts`, `packages/core/test/fixtures.ts`, `checkout-http.ts`.
- Test server dùng SQLite trong bộ nhớ/tệp tạm của helper, không đụng DB dev. Chỉ dùng dữ liệu thử, không dùng dữ liệu khách thật.
- Ảnh món: dùng fixture ảnh có sẵn (`packages/core/test/image-fixtures.ts`); test giao diện chỉ cần chuỗi `imageUrl`.
- Thời gian: truyền `nowMs` cố định vào `boardItems` để kiểm tra mốc hôm nay theo giờ Việt Nam.

## Ưu tiên

Quyền thao tác (từ chối 100% khi vai trò bị tắt, kể cả gọi API trực tiếp) và thứ tự danh sách phẳng; SSE nối lại không mất và không nhân đôi món.
