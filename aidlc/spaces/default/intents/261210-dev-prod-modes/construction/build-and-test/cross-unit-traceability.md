# Cross-Unit Traceability

Verdict: **pass** (không có ID chưa được phủ). Dự án chạy zero-Unit nên chỉ có một lần build ở code-generation.

| ID | Trạng thái | Nơi xây dựng hoặc lý do |
|---|---|---|
| FR1.1 | Đã phủ | `scripts/dev.ts` |
| FR1.2 | Đã phủ | `scripts/dev.ts` |
| FR1.3 | Đã phủ | `scripts/test/dev.test.ts` (và `scripts/dev.ts`) |
| FR1.4 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| FR1.5 | N/A | Hành vi có sẵn của server; không có code mới, chưa kiểm chứng |
| FR2.1 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| FR2.2 | Đã phủ | `scripts/db-migrate.ts` (hành vi có sẵn) |
| FR2.3 | Đã phủ | `scripts/db-migrate.ts` (hành vi có sẵn) |
| FR2.4 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| FR3.1 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| FR3.2 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| FR3.3 | Đã phủ | `docs/running.md` |
| NFR1 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| NFR2 | N/A | Hành vi có sẵn của server; chưa kiểm chứng ở dev |
| NFR3 | Đã phủ | `scripts/dev.ts` |
| NFR4 | Đã phủ | `scripts/test/package-scripts.test.ts` |
| NFR5 | Đã phủ | `scripts/dev.ts` |

Tests chạy bằng `bun test` trong Node/Bun, không dùng trình duyệt thật; không có yêu cầu nào về hành vi trình duyệt được coi là đã kiểm chứng.
