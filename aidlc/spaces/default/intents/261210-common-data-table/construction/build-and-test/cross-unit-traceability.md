# Cross-Unit Traceability — common-data-table

Verdict: **PASS** (`aidlc engine sensor-traceability --stage build-and-test`: `pass: true`, không có mục chưa phủ). Công việc không chia Unit; Owning Stage của mọi dòng là `code-generation`.

| ID | Phủ | File đích |
|---|---|---|
| FR1.1 | có | apps/web/src/components/data-table.tsx |
| FR1.2 | có | apps/web/src/lib/data-table-search.ts |
| FR1.3 | có | apps/web/test/data-table.test.tsx |
| FR1.4 | có | packages/ui/test/button-variants.test.ts |
| FR2.1 | có | apps/web/src/components/accounts-view.tsx |
| FR2.2 | có | apps/web/src/components/menu-admin-view.tsx |
| FR2.3 | có | apps/web/src/components/ingredients-view.tsx |
| FR2.4 | có | apps/web/src/components/tables-admin-view.tsx |
| FR2.5 | có | apps/web/src/components/query-table.tsx |
| FR3.1 | có | apps/web/src/components/query-table.tsx |
| FR3.2 | có | apps/web/src/components/accounts-view.tsx |
| FR3.3 | có | apps/web/src/components/table.tsx |
| NFR1 | có | apps/web/test/a1.test.tsx |
| NFR2 | có | apps/web/test/data-table.test.tsx |
| NFR3 | có | apps/web/test/data-table-query.test.ts |
| NFR4 | có | apps/web/test/no-raw-html.test.ts |
| NFR5 | có | apps/web/src/lib/data-table-search.ts |

Mục chưa phủ: không có.
