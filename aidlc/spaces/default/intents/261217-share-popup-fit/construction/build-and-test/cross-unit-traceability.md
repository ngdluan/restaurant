# Cross-Unit Traceability — share-popup-fit

Kết quả: **PASS**. 10 mã được phủ, không có mã nào chưa phủ (`sensor-traceability --stage build-and-test`). Workflow không có Unit, nên chỉ có stage code-generation.

| ID | Trạng thái | Nơi xây dựng |
|---|---|---|
| FR1.1 | Phủ | `packages/ui/src/field.tsx` |
| FR1.2 | Phủ | `packages/ui/src/field.tsx` |
| FR2.1 | Phủ | `packages/ui/test/field.test.tsx` |
| FR2.2 | Phủ | `apps/web/src/components/waiter/InviteQrDialog.tsx` |
| FR2.3 | Phủ | `packages/ui/test/field.test.tsx` |
| FR3.1 | Phủ | `apps/web/src/components/guest-header.tsx` |
| FR3.2 | Phủ | `apps/web/test/guest-header.test.tsx` |
| NFR1 | Phủ | `packages/ui/test/field.test.tsx` |
| NFR2 | Phủ | `packages/ui/src/field.tsx` (chỉ kiểm bằng lớp CSS, xem ma trận) |
| NFR3 | Phủ | `apps/web/test/guest-header.test.tsx` |

Không có mã nào được giao sang Unit khác.
