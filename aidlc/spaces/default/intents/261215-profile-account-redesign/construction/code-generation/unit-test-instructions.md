# Hướng dẫn test — profile-account-redesign

Chiến lược: Minimal (mỗi yêu cầu chính có ít nhất một test, mỗi thành phần có test đường đi đúng). Phương pháp: test-after theo từng lớp (hợp đồng, miền, API, giao diện). Không đặt mức phủ tối thiểu (lựa chọn của nhóm); các test hiện có phải giữ xanh.

## Khung test
`bun test`. Web test dùng `renderToStaticMarkup` và khoá bằng `data-testid`.

## Lệnh chạy theo phạm vi (chạy từ thư mục gốc dự án)

Tất cả test chạm tới thay đổi này:

```
bun test packages/contracts/test/contracts.test.ts packages/core/test/staff-access-admin.test.ts apps/server/test/admin-routes.test.ts apps/server/test/e2e/admin.test.ts apps/web/test/a1.test.tsx
```

Test mới dự kiến thêm cho thay đổi này (đặt cạnh test cùng lớp; developer thêm tên tệp thật vào lệnh trên khi tạo):

- `apps/server/test/profile-routes.test.ts` (route `PUT /me/profile`, `POST /admin/accounts` có email)
- `apps/web/test/profile-view.test.tsx` (markup trang Profile)

Cổng chung trước khi commit vào `claude`: `bun run verify` (Biome + `tsc --noEmit` + `bun test`).

## Mức phủ mong đợi
Không có mức phủ tối thiểu. Mỗi FR/NFR trong `requirements.md` có ít nhất một test hoặc một dòng truy vết giải thích vì sao không (ví dụ NFR6 không cần migration).

## Giả lập và dữ liệu
- Test core dùng cơ sở dữ liệu SQLite trong bộ nhớ như các test `staff-access` hiện có.
- Test route dùng helper trong `apps/server/test/helpers.ts`.
- Chỉ dùng dữ liệu thử (ví dụ `staff1@example.test`); không dùng dữ liệu khách hàng thật và không ghi khoá hay bí mật vào mã.

## Các test cũ phải cập nhật (vì bỏ admin đặt lại mật khẩu)
`packages/core/test/staff-access-admin.test.ts` (237-246, 349-354), `apps/server/test/admin-routes.test.ts` (166-179), `packages/contracts/test/contracts.test.ts` (56-64), `apps/web/test/a1.test.tsx` (61-125), `apps/server/test/e2e/admin.test.ts`. Cập nhật để khẳng định hành vi mới (admin bị từ chối khi gửi `newPassword`), không xoá để qua mặt.
