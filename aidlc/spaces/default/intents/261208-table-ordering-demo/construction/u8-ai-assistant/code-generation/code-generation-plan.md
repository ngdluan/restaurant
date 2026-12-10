# Kế hoạch Code Generation — U8 `u8-ai-assistant`

## Summary

- Builds: trợ lý AI cho khách ("Ask the assistant" gợi ý món từ menu, không có quyền ghi giỏ) và "Fill with AI" cho Quản lý khi nhập món; hai nhà cung cấp qua cổng `LlmProvider` (DeepSeek trước, Google AI Studio dự phòng, 15 giây mỗi bên, 30 giây tổng), hạn mức 20 câu mỗi 10 phút mỗi phiên, bảo vệ chống chèn lệnh, lỗi AI không ảnh hưởng đặt món
- Touches: `packages/{contracts,core}/`, `apps/server/src/{ai,api,config,server}.ts`, `apps/web/src/{lib,components/assistant}/` (menu, form món), `scripts/public-env.txt`, `.env.example`, `apps/server/package.json` (+ `bun.lock`)
- Tests: khoảng 60 test `bun test` chỉ dùng `FakeProvider` (trả lời, trễ, lỗi, treo, bị dẫn dắt; bộ ≥ 12 câu tấn công), không gọi dịch vụ thật; chạy lại toàn bộ test U1–U7

## Assumptions

- Thư viện mới `@google/adk` ở `apps/server` (đã được spike S2 nạp trên Bun). Cài ở Step 5 bằng `bun add`.
- Hai khóa `DEEPSEEK_API_KEY` và `GOOGLE_AI_STUDIO_API_KEY` chỉ đọc từ `.env`, để trống ở `.env.example`, không vào `AppConfig`, không ghi log, không gửi tới trình duyệt. Ba biến công khai `ASSISTANT_ENABLED`, `DEEPSEEK_MODEL`, `GOOGLE_MODEL`.
- Không có khóa thật khi xây: spike S2/S3 với khóa thật (NFR16.2) KHÔNG chạy ở stage này. Adapter thật được viết theo tài liệu và kiểm bằng lỗi giả; việc chạy với khóa thật là bước kiểm tay của người làm trước demo (xem `code-summary.md`). Nếu adapter ADK không đạt, cổng `LlmProvider` cho phép đổi sang adapter HTTP trực tiếp.
- Mic (US9.2) và "Fill with AI" (US9.3) làm sau cùng và có thể đánh dấu Deferred nếu thiếu thời gian.

## Đầu vào

Tệp Functional Design (BR30–BR37), NFR Requirements, NFR Design, Infrastructure Design của U8; `contract-summary.md` (C8), `requirements.md` (FR13, NFR12), `spikes/` (kết quả S2/S3); mã `apps/server/src/{config,secrets,server}.ts`, `apps/server/src/api/routes.ts`, `apps/web/src/lib/api.ts`.

## Phương pháp kiểm thử

Test-after theo lớp (team.md), Standard, không sàn phủ, `bun test` theo đường dẫn ở `unit-test-instructions.md`; cổng `bun run verify`; mọi test dùng `FakeProvider`, không mạng.

## Các bước

- [x] **Step 1 — Contract và cấu hình.** `AssistantAskBodySchema`, `AssistantAnswerSchema`, `AiFillBodySchema`, `AiFillResultSchema`; `AppConfig.assistant` và ba biến công khai; `.env.example` hai khóa trống; `public-env.txt`; `Logger` nhận hai giá trị khóa để lọc. Test: `packages/contracts/test/u8-contracts.test.ts`, `apps/server/test/u8-config.test.ts`. Truy vết: NFR6.42, NFR12.10, NFR7.9, NFR14.32.
- [x] **Step 2 — Lõi `ai-assistant`.** `chain.ts` (`LlmProvider`, `runChain` 15s/30s, dự phòng), `prompt.ts` (`buildMenuContext` giới hạn 120.000 ký tự, `sanitizeForPrompt`, dữ liệu là dữ liệu), `validate.ts` (`validateAnswer`, `validateFill`, canary, lời từ chối cố định, chỉ gợi ý món có thật và còn bán), `limits.ts` (cửa sổ trượt 20/10 phút theo phiên, tối đa 4 câu đồng thời); lõi không import `shared-cart`, `@google/adk` hay `fetch`. Test: `packages/core/test/ai-assistant.test.ts`, `ai-chain.test.ts`, `ai-limits.test.ts`, `ai-attacks.test.ts` (FakeProvider bị dẫn dắt, ≥ 12 câu). Truy vết: BR30–BR37, NFR12.4–NFR12.9, NFR2.35–NFR2.41, NFR4.19–NFR4.21, NFR6.45–NFR6.48.
- [x] **Step 3 — Adapter nhà cung cấp.** `apps/server/src/ai/{deepseek,google,index}.ts`: `DeepSeekProvider` (HTTP), `GoogleProvider` (ADK `LlmAgent` + `Gemini`, hủy khi quá hạn), `loadAssistantSecrets`, `buildProviders` (thiếu khóa thì bỏ nhà cung cấp đó); không ghi khóa vào log. Test: `apps/server/test/ai-adapters.test.ts` (fetch giả cho DeepSeek, lỗi và hạn giả cho Google, khóa không lọt vào lỗi hay log). Truy vết: NFR6.43, NFR6.44, NFR7.9, NFR7.10–NFR7.12, NFR16.2.
- [x] **Step 4 — Route.** `ai-routes.ts`: `POST /sessions/{sessionId}/assistant` (thiết bị đúng phiên, phiên mở, câu hỏi 1–500 ký tự, 409 `SESSION_CLOSED`, 400 rỗng, 429 `RATE_LIMITED` "Please try again in a few minutes") và `POST /admin/dishes/ai-fill` (Quản lý, SuperAdmin); không tự gửi lại; `logAsk` không ghi nội dung câu hỏi. Test: `apps/server/test/ai-routes.test.ts`, `ai-failure-isolation.test.ts` (cả hai nhà cung cấp lỗi thì đặt món vẫn chạy). Truy vết: NFR6.41, NFR14.30, NFR12.7.
- [x] **Step 5 — Giao diện.** Cài `@google/adk` ở server (`bun add`); `ApiOptions.retry`/`timeoutMs`; `lib/assistant.ts` (`useAssistant`, `acceptAnswer`); `AssistantFab`, `AssistantPanel`, `SuggestionCard`, `AiSuggestedTag`; thêm món từ thẻ gợi ý qua route giỏ có sẵn; chỉ hiện khi `ASSISTANT_ENABLED`; lỗi AI ẩn êm. Test: `apps/web/test/u8-ui.test.tsx`, `no-raw-html.test.ts`. Truy vết: BR30–BR33, NFR9.7, NFR10.7, NFR2.42, NFR3.8.
- [x] **Step 6 — Mic và Fill with AI (có thể Deferred).** `VoiceButton` (Web Speech API, ẩn khi không hỗ trợ), `FillWithAiButton` ở form món. Test: `apps/web/test/u8-fill.test.tsx`. Truy vết: AC9.2.x, AC9.3.x.
- [x] **Step 7 — Dữ liệu mẫu, tài liệu, kiểm toàn bộ.** `scripts/{demo,load-demo}.ts` thêm kịch bản AI dùng nhà cung cấp giả; chạy `bun run verify` và toàn bộ test; ghi vào `code-summary.md` danh sách kiểm tay với khóa thật (NFR16.2); viết `source-manifest.json`, `traceability.json`. Truy vết: NFR8.20–NFR8.24, NFR15.3.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:ea460ab977b8a1c8f41054ce5355b0cda7d554e70eed656960b92168b8d41300",
  "contract_sha256": "sha256:50214350b70f8eefeffe5e0b96ade37a5e13afc3555f4648ee7ac223a5b7f6ad"
}
```
