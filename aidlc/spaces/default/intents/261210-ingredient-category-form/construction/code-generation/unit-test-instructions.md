# Hướng dẫn test — Form Ingredient / Category hai cột

## Khung test

`bun test` (đã cấu hình sẵn trong repo). Test giao diện dùng `renderToStaticMarkup` và `toContain`, không cần trình duyệt.

## Lệnh chạy (theo phạm vi công việc này)

```
bun test apps/web/test/image-form-layout.test.tsx apps/web/test/menu-admin-tabs.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx apps/web/test/no-raw-html.test.ts
```

Cổng kiểm tra trước commit (theo team.md): `bun run lint`, `bun run typecheck`, `bun run test`.

## Phạm vi (Minimal)

Khoảng 6 test mới cho FR1–FR3 và NFR1–NFR2 (xem bảng trong kế hoạch), cộng cập nhật test hiện có.

## Mức phủ

Team không đặt mức phủ tối thiểu; không có ngưỡng phủ để kiểm tra.

## Mock và dữ liệu test

Không mock. Dùng `draftFromSingle` (`apps/web/src/lib/image-draft.ts`) để tạo bản nháp ảnh và dữ liệu thử cho category/ingredient như các test hiện có. Không dùng dữ liệu khách hàng thật.
