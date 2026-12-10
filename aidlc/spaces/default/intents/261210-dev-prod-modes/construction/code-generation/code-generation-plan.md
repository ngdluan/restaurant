# Kế hoạch Code Generation: chế độ dev (hot reload) và production (build tự migrate)

## Summary

- Builds: script `bun run dev` có hot reload (server `--watch` + vite dev), `bun run build` tự migrate rồi build web, `bun run start` chạy production.
- Touches: `package.json`, `scripts/dev.ts` (mới), `docs/running.md` (mới), `scripts/test/dev.test.ts` và `scripts/test/package-scripts.test.ts` (mới).
- Tests: 2 file test, khoảng 8 test (đơn vị, theo từng yêu cầu), chạy bằng `bun test`.

## Bối cảnh và nguồn

Trace tới `requirements.md`: FR1.1 đến FR1.5, FR2.1 đến FR2.4, FR3.1 đến FR3.3, NFR1 đến NFR5. Lựa chọn của người làm: Q1 A (server + web hot reload), Q2 A (migrate trong build), Q3 A (start production).

Hiện trạng: `dev` chỉ chạy `apps/server/src/main.ts`; `build` là `turbo run build`; `db:migrate` chạy `scripts/db-migrate.ts` (sao lưu SQLite, từ chối chạy khi server đang chạy, thoát mã 1 khi lỗi); web production phục vụ từ `apps/web/dist`.

## Các bước

- [x] Step 1: Tạo `scripts/dev.ts` (FR1.1, FR1.2, FR1.3, FR1.4, FR1.5, NFR2, NFR5). Xuất hàm thuần `devOrigins(allowed, vitePort)` trả về danh sách origin gồm origin hiện có trong `ALLOWED_ORIGINS` cộng `http://localhost:<vitePort>` và `http://127.0.0.1:<vitePort>`, không trùng lặp. Phần chạy chính (chỉ khi `import.meta.main`): từ chối chạy nếu server đã chạy trên PORT; khởi động server bằng `bun --watch run apps/server/src/main.ts` (cwd ở gốc repo, env có `ALLOWED_ORIGINS` đã nối thêm origin của vite) và web bằng `bun --bun vite dev --port 5173 --strictPort` (cwd `apps/web`); chuyển tiếp log; in URL web và API; khi một tiến trình thoát hoặc nhận SIGINT/SIGTERM thì dừng tiến trình còn lại và thoát với mã tương ứng. `.env` được nạp vì Bun tự đọc `.env` ở cwd gốc và script `dev` truyền `--env-file=.env`.
- [x] Step 2: Sửa `package.json` (FR1.1, FR2.1, FR2.4, FR3.1, FR3.2, NFR1):
  - `dev`: `bun --env-file=.env scripts/dev.ts`
  - `build`: `bun scripts/db-migrate.ts && turbo run build` (migrate trước, mã thoát khác 0 thì web không bị build; FR2.2 và FR2.3 nhờ hành vi hiện có của `db-migrate.ts`)
  - `build:web`: `turbo run build` (build web không đụng DB)
  - `start`: `bun --env-file=.env run apps/server/src/main.ts`
  - `verify`: thay `bun run build` bằng `bun run build:web`, để lệnh kiểm tra trước commit không migrate DB thật (NFR1, NFR4)
  - giữ nguyên `demo`, `db:migrate` và các script khác (FR2.4)
- [x] Step 3: Tài liệu ngắn `docs/running.md` (FR3.3): hai chế độ, các lệnh, cổng, lưu ý "build lúc server đang chạy sẽ bị từ chối", và `build:web` khi chỉ muốn build web.
- [x] Step 4: Test (Minimal, 1 test mỗi yêu cầu có thể kiểm thử) với `bun test`:
  - [x] `scripts/test/dev.test.ts`: `devOrigins` thêm origin vite (FR1.3); giữ origin có sẵn; không trùng lặp; chấp nhận danh sách rỗng.
  - [x] `scripts/test/package-scripts.test.ts`: `dev` dùng `scripts/dev.ts` và nạp `.env` (FR1.1, FR1.4); `build` chạy `scripts/db-migrate.ts` trước `turbo run build` (FR2.1); `start` nạp `.env` và chạy `apps/server/src/main.ts`, không chứa migrate (FR3.1, FR3.2); `verify` không gọi `build` có migrate (NFR1, NFR4); `db:migrate` và `demo` còn nguyên (FR2.4).
  - Cấu hình test: dùng cấu hình `bun test` sẵn có; thêm `scripts/test` đã nằm trong script `test` của root.
- [x] Step 5: Chạy lệnh test của bước này, rồi `bun run lint` và `bun run typecheck` cho các file mới (Biome, `tsc --noEmit`).
- [ ] Step 6: Kiểm tra thủ công (không tự động): chạy `bun run dev`, xác nhận hai tiến trình lên, sửa một file web thấy HMR và sửa một file server thấy server restart; chạy `bun run build` rồi `bun run start`. Ghi kết quả vào `code-summary.md`; phần không chạy được ở đây ghi rõ lý do.

## Assumptions

- Cổng vite dev cố định 5173 với `--strictPort` để origin dev biết trước; đây là lựa chọn của nhà phát triển vì yêu cầu chỉ nói "cổng của vite" và không nêu số cụ thể.
- Origin của vite chỉ được nối vào `ALLOWED_ORIGINS` của tiến trình server do `scripts/dev.ts` khởi chạy, nên không ảnh hưởng `start` hay `demo` (giữ NFR3).
- Dev dùng `bun --watch` thay vì `--hot` (đã chốt ở giả định của `requirements.md`).
- `verify` đổi sang `build:web` để không migrate DB thật khi kiểm tra; đây là thay đổi ngoài yêu cầu nhưng cần để giữ NFR1 và NFR4.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d70674a42d32fa2e45de32feb1028a81f95de993ff244f4cd8a0dc0417e56644",
  "contract_sha256": "sha256:8d9ac9c4e6c1052f4960867c6eed39c789c1f98c0920c5f455f337112d5d7b10"
}
```
