# Câu hỏi CI Pipeline

Nhóm đã trả lời các câu này khi chốt thực hành làm việc (practices-discovery) và ghi trong `team.md`. Không hỏi lại người làm; mỗi câu trả lời dẫn nguồn.

## Sources

- [memory:M1] `aidlc/spaces/default/memory/team.md`, mục Way of Working, Testing Posture, Deployment, Code Style.
- [memory:M2] `aidlc/spaces/default/memory/project.md`, mục Forbidden và Mandated (bí mật và `.env`).

## Câu 1. Công cụ CI nào đang dùng?

[Answer]: Không có CI hosted. Cổng kiểm tra là lệnh local `bun run verify` (biome, tsc, bun test, build, quét bí mật), phải xanh trước mỗi commit vào `claude` [memory:M1].

## Câu 2. Chiến lược nhánh là gì?

[Answer]: Commit thẳng vào nhánh `claude`, không tách nhánh, không squash, không pull request [memory:M1].

## Câu 3. Cần cổng chất lượng nào trước khi merge?

[Answer]: Một lệnh local xanh: lint, type-check, test, build và quét bí mật. Không đặt mức phủ tối thiểu, có chủ ý [memory:M1] [memory:M2].

## Câu 4. Dùng kho artifact nào (ECR, CodeArtifact, S3)?

[Answer]: Không có. Bản demo chạy trên máy người làm, đưa ra HTTPS qua Cloudflare tunnel; không đóng gói image hay publish artifact [memory:M1].

## Assumptions & Open Questions

None.
