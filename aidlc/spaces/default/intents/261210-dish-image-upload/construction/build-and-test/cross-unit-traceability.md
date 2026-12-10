# Cross-Unit Traceability

Verdict: **PASS** — không có ID nào chưa được phủ (công việc không chia Unit).

| ID | Nơi xây dựng |
|---|---|
| FR1.1, FR1.3 | packages/core/src/menu-catalog/dish-image.ts |
| FR1.2 | packages/core/test/dish-image-variants.test.ts |
| FR1.4, FR1.6 | packages/core/src/uploads/files.ts |
| FR1.5 | apps/server/test/dish-image-variants.test.ts |
| FR2.1, FR2.3 | packages/core/src/menu-catalog/dish-image-urls.ts |
| FR2.2 | apps/server/src/api/uploads.ts |
| FR3.1, FR3.3, FR3.6, FR4.1 | apps/web/src/components/dish-card.tsx |
| FR3.2 | apps/web/src/components/menu-screen.tsx |
| FR3.4, FR3.5, NFR5 | apps/web/test/dish-card-cover.test.tsx |
| NFR1, NFR4 | packages/core/test/dish-image-variants.test.ts |
| NFR2 | apps/server/test/menu-perf.test.ts |
| NFR3 | apps/server/test/dish-image-variants.test.ts |
| NFR6 | packages/core/src/menu-catalog/dish-image.ts |

Các kiểm tra giao diện chạy trong Node và DOM giả lập, không phải trình duyệt thật.
