# Cấu hình CI

## Sources

- [memory:M1] `team.md`: không có CI, cổng là lệnh local, commit thẳng vào `claude`.
- [memory:M2] `project.md`: không hardcode khoá, không commit `.env`.
- `build-and-test/build-and-test-summary.md` và `test-results.md`: lệnh đã chạy xanh (969 pass, 0 fail).

## Quyết định

Không tạo pipeline hosted (không buildspec, không workflow YAML trong repo). Lý do: nhóm một người, dưới 2 tuần, không có CI và không có staging hay production. Pipeline của dự án là chính lệnh local dưới đây; cấu hình này ghi lại cách chạy nó nhất quán.

## Lệnh cổng

```
bun run verify
```

Lệnh chạy theo thứ tự: `bun run lint` (biome check), `bun run typecheck` (turbo, tsc strict), `bun run test` (bun test cho contracts, core, db, ui, server, web, scripts), `bun run build` (turbo), `bun scripts/scan-secrets.ts`. Bất kỳ bước nào lỗi thì cả lệnh lỗi.

## Khi nào chạy

| Thời điểm | Việc | Ai |
|---|---|---|
| Trước mỗi commit vào `claude` | `bun run verify` phải exit 0 | Người làm |
| Trước khi demo hoặc cập nhật bản chạy | `bun run verify`, sao lưu SQLite, chạy migration | Người làm |

## Tuỳ chọn khi có CI sau này (chưa áp dụng)

Nếu nhóm bật GitHub Actions, một job duy nhất là đủ: cài Bun, `bun install --frozen-lockfile`, rồi `bun run verify`. Không đưa khoá API thật vào CI; các test dùng nhà cung cấp AI giả và `test/setup.ts` xoá biến khoá thật.

## Kho artifact

Không có. Không đóng gói image, không publish.

## Hạn chế

- Cổng này do người làm tự giữ, không có máy khác ép buộc.
- Không đo mức phủ (quyết định có chủ ý trong `team.md`).
