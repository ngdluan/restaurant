# Unit Test Instructions: customer-ui-polish

Test strategy: Minimal (khoảng một test cho mỗi nhóm yêu cầu, cộng happy-path cho từng thành phần thay đổi); bộ test hiện có phải giữ xanh. Phương pháp: test-after theo từng lớp.

## Framework

`bun test` với `renderToStaticMarkup` (react-dom/server), khóa theo `data-testid`. Không cần cấu hình thêm.

## Lệnh chạy (chỉ các file của công việc này, chạy từ gốc workspace)

```
bun test packages/ui/test/field.test.tsx apps/web/test/u4-ui.test.tsx apps/web/test/u7-ui.test.tsx apps/web/test/guest-header.test.tsx
```

Cổng kiểm tra cục bộ trước commit (Build and Test chạy): `bun run verify`.

## Phạm vi test

| Yêu cầu | Test |
|---|---|
| FR1 | `guest-header.test.tsx`: tên quán + logo/chữ cái đầu + nhãn bàn, không còn "Table Ordering" |
| FR2 | `u4-ui.test.tsx`: icon thùng rác `Remove {dish}`, ô note ẩn + "Add note", note có sẵn + "Edit", giá `whitespace-nowrap`, nút +/− vùng chạm 44 px |
| FR3 | `field.test.tsx`: Dialog `fixed inset-0`, Escape gọi `onDismiss` |
| FR4 | `u4-ui.test.tsx`: nút hủy `absolute` có `aria-label`; món Cooking không có "x" |

## Mock và dữ liệu

Không mock mạng. Dữ liệu thử dựng trong test (món "Pho", giá nguyên VND). Không dùng dữ liệu khách thật.

## Mức phủ

Không đặt sàn phủ (team.md). Không có ngưỡng coverage trong cấu hình nên không có gì để Build and Test đo.
