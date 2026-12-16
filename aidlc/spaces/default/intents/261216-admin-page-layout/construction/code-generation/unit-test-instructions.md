# Unit Test Instructions: admin-page-layout

Chiến lược test: Minimal, phương pháp test-after (viết cài đặt của từng lớp trước, rồi viết và chạy test của lớp đó). Không đặt mức phủ tối thiểu theo `team.md`; không có thay đổi cấu hình ngưỡng nào.

## Thiết lập

- Bộ chạy test: `bun test` (đã có, không đổi cấu hình). Test giao diện dùng `renderToStaticMarkup` và `data-testid`, theo mẫu `apps/web/test/m6.test.tsx` và `apps/web/test/a1.test.tsx`.
- Không cần dữ liệu thử ngoài các đối tượng dựng sẵn trong từng file test. Không dùng dữ liệu khách hàng thật.

## Lệnh chạy (chạy từ gốc repo)

Thành phần dùng chung (Step 3):

```
bun test apps/web/test/admin-toolbar.test.tsx
```

Từng màn:

```
bun test apps/web/test/m7.test.tsx
bun test apps/web/test/m4.test.tsx apps/web/test/menu-admin-tabs.test.tsx
bun test apps/web/test/m6.test.tsx
bun test apps/web/test/a1.test.tsx apps/web/test/user-management.test.tsx
```

Kiểm tra toàn bộ phần web và cổng local (Step 12):

```
bun test apps/web/test
```

```
bun run lint
```

```
bun run typecheck
```

## Test cần có (Minimal: một test cho mỗi nhóm yêu cầu, và sàn happy-path cho từng component)

| Yêu cầu | Test | File |
|---|---|---|
| FR1.1, FR1.2 | Mặc định không có `m7-form`, có `m7-add`; khi `formOpen` thì có form và không có `m7-add` | `m7.test.tsx` |
| FR1.3, FR1.4 | Form mở có `m7-cancel` (cả khi thêm mới); sửa một hàng đổ dữ liệu hàng vào form | `m7.test.tsx` |
| FR1.5 | Lỗi `name` hiện dưới ô name khi form mở (test hiện có được giữ) | `m7.test.tsx` |
| FR2.1, FR2.2, FR2.5 | Tab, search và Add nằm trong cùng một hàng `flex flex-wrap`, đúng thứ tự | `admin-toolbar.test.tsx` |
| FR2.3 | Ingredients/Table setup không có tab: search bên trái, Add bên phải trong cùng hàng; Categories chỉ có tab + Add | `m6.test.tsx`, `m4.test.tsx` |
| FR2.4 | Đổi tab đổi nội dung hàng; Permissions không có search/Add; DOM chỉ có một tablist | `menu-admin-tabs.test.tsx`, `a1.test.tsx` |
| FR2.6 | Không còn hàng Add riêng ngoài hàng công cụ (không có `div` chỉ chứa nút Add) | `m6.test.tsx` |
| FR3.1 | Vỏ bốn màn dùng `max-w-6xl` | từng file test màn |
| NFR1 | `m4-add-category`, `m4-add-dish`, `m4-tab-*`, `m6-add`, `a1-add`, `m9-tab-*`, `m7-*` vẫn có mặt | từng file test màn |
| NFR2 | Nút tab giữ lớp `min-h-11` | `admin-toolbar.test.tsx` |

## Mock và dữ liệu

- Không gọi API thật: view là thuần, nhận props; route không được chạy trong test.
- Tối thiểu hai trường hợp lỗi hoặc biên cho mỗi file test mới (ví dụ: danh sách rỗng, form có lỗi trường), theo quy tắc `construction.md`.

## Mức phủ

Không có sàn phủ riêng của intent này. Cổng của team là lint + type-check + test xanh trước mỗi commit vào `claude`; Build and Test kiểm tra điều đó.
