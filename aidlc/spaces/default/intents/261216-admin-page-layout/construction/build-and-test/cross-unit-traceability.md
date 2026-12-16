# Cross-Unit Traceability: admin-page-layout

Verdict: PASS. Không có ID nào chưa được phủ (zero-Unit; stage `code-generation`).

| ID | Phủ | Nơi xây dựng hoặc kiểm chứng |
|---|---|---|
| FR1.1 | Có | `apps/web/src/components/tables-admin-view.tsx` |
| FR1.2 | Có | `apps/web/src/components/tables-admin-view.tsx` |
| FR1.3 | Có | `apps/web/src/routes/_staff.m7.tsx` |
| FR1.4 | Có | `apps/web/src/routes/_staff.m7.tsx` |
| FR1.5 | Có | `apps/web/test/m7.test.tsx` |
| FR2.1 | Có | `apps/web/test/admin-toolbar.test.tsx` |
| FR2.2 | Có | `apps/web/src/components/query-table.tsx` |
| FR2.3 | Có | `apps/web/src/components/toolbar-row.tsx` |
| FR2.4 | Có | `apps/web/src/components/tabs.tsx` |
| FR2.5 | Có | `apps/web/src/components/toolbar-row.tsx` |
| FR2.6 | Có | `apps/web/test/m6.test.tsx` |
| FR3.1 | Có | `apps/web/src/components/ingredients-view.tsx` |
| NFR1 | Có | `apps/web/test/m7.test.tsx` |
| NFR2 | Có | `apps/web/test/admin-toolbar.test.tsx` |
| NFR3 | Có | `package.json` (lệnh kiểm tra local) |

Ghi chú: các test chạy trong Bun với `renderToStaticMarkup`, không phải trình duyệt thật.
