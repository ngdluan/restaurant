# Unit Test Instructions: Nút hành động dùng icon

## Khung test

- Bộ chạy: `bun test` (tích hợp sẵn trong Bun, dùng `bun:test`). Không cần tệp cấu hình mới.
- Render component bằng `react-dom/server` (`renderToStaticMarkup`) như các test hiện có trong `apps/web/test`, nên không cần DOM giả.

## Lệnh chạy theo phạm vi (chạy từ thư mục gốc dự án)

Lớp 1, component dùng chung:

```
bun test packages/ui/test/icon-button.test.tsx
```

Lớp 2, các bảng quản trị:

```
bun test apps/web/test/a1.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx apps/web/test/m7.test.tsx
```

Lớp 3, danh sách khác:

```
bun test apps/web/test/u4-ui.test.tsx apps/web/test/w1.test.tsx
```

Cổng kiểm tra local trước khi commit (đã có trong dự án; chạy từng lệnh):

```
bunx biome check packages/ui apps/web
bunx tsc --noEmit -p packages/ui
bunx tsc --noEmit -p apps/web
bun test packages/ui apps/web
```

## Mức phủ mong đợi

Team không đặt mức phủ tối thiểu. Chiến lược Minimal: 1 test cho mỗi nhóm yêu cầu (FR1 đến FR4, NFR1, NFR2) và 1 test happy-path cho mỗi component (`IconButton`), khoảng 8 test mới. Bộ test hiện có phải vẫn xanh.

## Mock và stub

- Không mock thư viện icon: render thật `lucide-react` (SVG tĩnh).
- Các view nhận dữ liệu và handler qua props, nên test truyền dữ liệu mẫu và hàm rỗng, như các test hiện có.

## Dữ liệu test

- Dùng dữ liệu thử có sẵn trong các tệp test (tên món, tài khoản, bàn mẫu). Không dùng dữ liệu khách hàng thật.
- Khẳng định theo `aria-label`, `title` và `data-testid`, không dựa vào chữ hiển thị của nút chỉ có icon.
