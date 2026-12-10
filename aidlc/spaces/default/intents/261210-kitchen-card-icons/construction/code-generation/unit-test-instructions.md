# Unit test instructions — Kitchen card icon buttons

## Framework

`bun test` (đã cấu hình sẵn). Test của thẻ K1 nằm trong `apps/web/test/`.

## Lệnh chạy (theo phạm vi, chạy từ thư mục gốc dự án)

```
bun test apps/web/test/kitchen-card.test.tsx apps/web/test/k1.test.tsx apps/web/test/u5-merge.test.ts apps/web/test/w1.test.tsx
```

Cổng kiểm tra local trước khi commit (team.md): `bun run lint`, `bun run typecheck`, rồi lệnh test ở trên.

## Chiến lược

Minimal, test-after: một test cho mỗi yêu cầu, ở mức đơn vị (render thẻ thành chuỗi HTML như các test K1 hiện có).

| Test | Yêu cầu |
|---|---|
| Thứ tự nút trên thẻ Ready là revert, advance, remake | FR1.1, FR1.2 |
| Thẻ New không có revert; thẻ Served không có advance | FR1.3 |
| Mỗi nút có `aria-label` nêu hành động và cột đích; không còn chuỗi `->`/`<-` | FR2.1, FR2.3, NFR1 |
| Nút remake là icon, có `aria-label` "Remake" | FR2.2 |
| `data-testid` và hành vi `busy`/locked không đổi (các test K1 hiện có vẫn xanh) | FR3 |

## Mức phủ

Team không đặt mức phủ tối thiểu.

## Mocking và dữ liệu

Dùng helper `item(...)` và `card(...)` đã có trong `kitchen-card.test.tsx`; không cần mock mạng.
