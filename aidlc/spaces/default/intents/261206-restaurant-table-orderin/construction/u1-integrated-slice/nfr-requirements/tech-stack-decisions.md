# Nền công nghệ U1

Nguồn: [functional-spec](../functional-design/functional-spec.md), [rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

| ID | Quyết định và kiểm chứng |
|---|---|
| NFR4.1 | TypeScript monorepo dùng Turborepo và Bun workspaces, hai app web TanStack Start và API ElysiaJS; kiểm tra tương thích runtime trước khi khóa phiên bản. |
| NFR4.2 | SQLite và Drizzle lưu dữ liệu; shadcn/ui cho giao diện, SSE thông báo; kiểm chứng cài đặt và chạy local qua lockfile. |
| NFR4.3 | Lệnh format, lint, typecheck, build, test và độ phủ dùng local và CI; mục tiêu tối thiểu 80% độ phủ dòng theo phạm vi đã thống nhất. Nền tảng CI chọn sau. |
| NFR1.1 | Luồng chính dùng được trên điện thoại, tablet ngang và bàn phím, có nhãn và trạng thái bằng chữ; kiểm thử trình duyệt. |
| NFR2.1 | Bản local cấu hình địa chỉ web có thể truy cập từ thiết bị cùng mạng; HTTPS và tên miền cho ca thử sau nằm trong backlog. |

Google ADK, DeepSeek/Google AI và RAG thuộc backlog. Các phiên bản thư viện và runtime chưa được kiểm chứng, không coi là đã chốt.
