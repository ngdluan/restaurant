# Unit Test Instructions — common-data-table

## Framework
`bun test` (đã có sẵn). Test web dùng `renderToStaticMarkup` từ `react-dom/server`, không cần DOM. Chiến lược Minimal: khoảng 12 test mới, mỗi nhóm yêu cầu một test, cộng cập nhật test cũ; methodology test-after (viết test sau khi cài từng lớp).

## Lệnh chạy cho công việc này (chạy từ thư mục gốc)
- Logic bảng: `bun test apps/web/test/data-table-query.test.ts`
- Thành phần bảng: `bun test apps/web/test/data-table.test.tsx packages/ui/test`
- Các màn: `bun test apps/web/test/a1.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx apps/web/test/m7.test.tsx`
- Quét HTML thô: `bun test apps/web/test/no-raw-html.test.ts`
- Kiểm tra kiểu và lint: `bun run typecheck` và `bun run lint`

## Mức phủ
Nhóm không đặt mức phủ tối thiểu (team.md). Không đổi ngưỡng nào trong cấu hình test hay build.

## Mocking và dữ liệu thử
Không cần mock mạng: màn nhận dữ liệu qua props. Dữ liệu thử dựng tại chỗ (tài khoản, món, nguyên liệu, bàn giả); không dùng dữ liệu khách thật. Với kiểm tra hiệu năng 500 hàng, sinh mảng trong test.

## Ánh xạ test và yêu cầu
| Test | Yêu cầu |
|---|---|
| data-table-query: tìm bỏ dấu, lọc, sắp xếp, cắt trang | FR1.2 |
| data-table-query: 500 hàng dưới 200 ms | NFR3 |
| data-table: hàng, `aria-sort`, trạng thái rỗng | FR1.1, FR1.3, NFR2 |
| ui: `buttonVariants` size mới | FR1.4 |
| a1, m4, m6, m7: bảng, giữ `data-testid`, tìm/lọc/phân trang | FR2.1-FR2.5, FR3, NFR1 |
