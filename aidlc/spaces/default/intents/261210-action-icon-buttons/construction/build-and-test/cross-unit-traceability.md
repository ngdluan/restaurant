# Cross-Unit Traceability

Verdict: PASS. Không có ID nào chưa được phủ (kết quả `sensor-traceability --stage build-and-test`: `pass: true`, `uncovered: []`). Công việc không chia Unit, nên mọi dòng thuộc Code Generation.

| ID | Trạng thái | Nơi xây dựng |
|---|---|---|
| FR1.1 | Covered | `packages/ui/src/icon-button.tsx` |
| FR1.2 | Covered | `packages/ui/test/icon-button.test.tsx` |
| FR1.3 | Covered | `packages/ui/src/icon-button.tsx` |
| FR1.4 | Covered | `packages/ui/package.json` |
| FR2.1 | Covered | `packages/ui/src/action-icons.ts` |
| FR2.2 | Covered | `apps/web/src/components/ingredients-view.tsx` |
| FR3.1 | Covered | `apps/web/src/components/accounts-view.tsx` |
| FR3.2 | Covered | `apps/web/src/components/menu-admin-view.tsx` |
| FR3.3 | Covered | `apps/web/src/components/menu-admin-view.tsx` |
| FR4.1 | Covered | `apps/web/src/components/waiter/SessionDetail.tsx` |
| FR4.2 | Covered | `apps/web/src/components/orders-view.tsx` |
| FR5.1 | Covered (N/A) | Nút form và hộp thoại cố ý giữ chữ; không xây gì |
| NFR1 | Covered | `apps/web/test/m4.test.tsx` |
| NFR2 | Covered | `apps/web/test/w1.test.tsx` |
| NFR3 | Covered | `packages/ui/src/icon-button.tsx` |
| NFR4 | Covered (N/A) | Chạy cổng kiểm tra cục bộ (xem `test-results.md`) |

Lưu ý: các kiểm tra liên quan giao diện chạy trong Node bằng render tĩnh, không phải trình duyệt thật.
