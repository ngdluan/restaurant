# Unit Test Instructions — guest-table-menu

## Framework and setup

- Bộ chạy test: `bun test` (đã có sẵn trong repo; không cần cài thêm hay thêm file cấu hình).
- Render tĩnh bằng `renderToStaticMarkup` từ `react-dom/server`, giống `apps/web/test/guest-header.test.tsx` hiện có.

## Lệnh chạy (từ gốc workspace)

```
bun test apps/web/test/guest-header.test.tsx
```

Kiểm tra liên quan khi dọn route `/c7` (suite hiện có phải vẫn xanh):

```
bun test apps/web/test/home-invite.test.tsx apps/web/test/u4-ui.test.tsx apps/web/test/w1.test.tsx
```

## Phạm vi (chiến lược Minimal)

Mỗi yêu cầu một test ở mức hẹp nhất, mỗi thành phần ít nhất một test happy-path: 4 test mới (A–D trong plan Step 5) cộng test hiện có của `GuestHeader`.

## Mức phủ

Nhóm không đặt sàn phủ tối thiểu (team.md). Không có ngưỡng phủ nào để kiểm tra.

## Mocking và dữ liệu thử

Không mock mạng: test chỉ render markup tĩnh và đọc file. `useShop` có giá trị mặc định nên không cần provider (như test hiện có). Dữ liệu thử là nhãn bàn giả như "Table 5".
