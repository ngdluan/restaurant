# Cross-Unit Traceability — guest-table-menu

Kết quả: **PASS**. 12 mã được phủ, không có mã nào chưa phủ (`sensor-traceability --stage build-and-test`). Đây là workflow không có Unit, nên chỉ có stage code-generation.

| ID | Trạng thái | Nơi xây dựng |
|---|---|---|
| FR1.1 | Phủ | `apps/web/src/components/guest-header.tsx` |
| FR1.2 | Phủ | `apps/web/src/components/guest-header.tsx` |
| FR1.3 | Phủ | `apps/web/test/guest-header.test.tsx` |
| FR2.1 | Phủ | `apps/web/src/components/guest-header.tsx` |
| FR2.2 | Phủ | `apps/web/src/components/waiter/InviteQrDialog.tsx` |
| FR2.3 | Phủ | `apps/web/src/components/waiter/InviteQrDialog.tsx` |
| FR2.4 | Phủ | `apps/web/src/components/invite-view.tsx` |
| FR3.1 | Phủ | `apps/web/test/guest-header.test.tsx` |
| NFR1 | N/A | Không đổi server hay quyền; quy tắc của endpoint join-codes giữ nguyên |
| NFR2 | Phủ | `apps/web/test/guest-header.test.tsx` |
| NFR3 | Phủ | `apps/web/src/components/guest-header.tsx` (chỉ kiểm bằng class, xem ma trận) |
| NFR4 | Phủ | `apps/web/test/guest-header.test.tsx` |

Không có mã nào được giao sang Unit khác (`handed_off` rỗng).
