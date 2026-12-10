# Thành phần logic — U8 `u8-ai-assistant`

## Thành phần U8 thêm hoặc đổi

| Thành phần | Vị trí | Việc |
|---|---|---|
| `AiAssistant` (`ask`, `fillDish`; hằng số `QUESTION_MAX=500`, `WINDOW_MS=600000`, `WINDOW_LIMIT=20`, `PROVIDER_TIMEOUT_MS=15000`, `TOTAL_TIMEOUT_MS=30000`, `MAX_INFLIGHT=4`, `MENU_CONTEXT_MAX_CHARS=120000`, `MAX_SUGGESTIONS=5`, `MAX_QTY=10`) | `packages/core/src/ai-assistant/index.ts` (đăng ký ở `Core`) | NFR2.35–NFR2.41, NFR12.4–NFR12.9, NFR4.19–NFR4.21 |
| `LlmProvider` (cổng), `ProviderError`, `runChain` | `packages/core/src/ai-assistant/chain.ts` | NFR12.4, NFR12.5, NFR2.37 |
| `buildMenuContext`, `buildPrompt`, `sanitizeForPrompt`, `PromptInput` | `.../prompt.ts` | NFR6.45, NFR6.46, NFR8.20 |
| `validateAnswer`, `validateFill`, canary, lời từ chối cố định | `.../validate.ts` | NFR6.46, NFR6.47, NFR4.21, NFR12.9 |
| `SlidingWindowLimiter`, `InflightGate` | `.../limits.ts` | NFR6.48, NFR8.21, NFR8.22 |
| `AssistantAskBodySchema`, `AssistantAnswerSchema`, `AiFillBodySchema`, `AiFillResultSchema` | `packages/contracts/src/schemas.ts` | NFR6.42, NFR6.47 |
| Adapter `DeepSeekProvider`, `GoogleProvider` (ADK `LlmAgent` + `Gemini` + `InMemoryRunner`), `loadAssistantSecrets`, `buildProviders` | `apps/server/src/ai/{deepseek,google,index}.ts` | NFR6.43, NFR6.44, NFR7.9, NFR16.2 |
| Hai route `POST /sessions/{sessionId}/assistant` và `POST /admin/dishes/ai-fill`, `logAsk` | `apps/server/src/api/ai-routes.ts` (đăng ký trong `app.ts`) | NFR6.41, NFR14.30, NFR12.7 |
| `AppConfig.assistant`, `CONFIG_VARS` (ba biến công khai), `scripts/public-env.txt`, `.env.example` (hai khóa trống) | `apps/server/src/config.ts`, `scripts/`, gốc repo | NFR12.10, NFR7.9, NFR14.32 |
| `ApiOptions.retry`, `ApiOptions.timeoutMs` | `apps/web/src/lib/api.ts` | NFR12.7, NFR3.8 |
| `useAssistant`, `acceptAnswer`, `speechSupport` | `apps/web/src/lib/assistant.ts` | NFR3.8, NFR6.47 |
| `AssistantFab`, `AssistantPanel`, `SuggestionCard`, `VoiceButton`, `AiSuggestedTag`, `FillWithAiButton` | `apps/web/src/components/` (`assistant/`), thay đổi nhỏ ở `menu-screen.tsx`, `dish-form-view.tsx` | NFR2.42, NFR9.7, NFR10.7, NFR11.7 |
| `FakeProvider` (trả văn bản, trễ, lỗi, treo tới khi hủy, bị dẫn dắt), bộ câu tấn công | `packages/core/test/` | NFR15.3, NFR6.46 |
| Dữ liệu mẫu | `scripts/{demo,load-demo}.ts` | NFR8.23 |

## Điểm tích hợp với mã U1 đến U7

- `menuCatalog.listOnSale` (U3), `listAdminCategories` và đọc nguyên liệu (U3), `tableSessions.getSession` (U1, U4), `defineRoute` với `handle` bất đồng bộ, `read()`, `rateLimited()`, `Logger` (U1, U4) dùng nguyên.
- Thêm món vào giỏ từ thẻ gợi ý đi qua `POST /sessions/{id}/cart/lines` có sẵn (U4); lõi AiAssistant **không** gọi `sharedCart`.
- Không đổi pipeline ghi, `emit`, kênh SSE, `rate-limit.ts` (U4) hay mã lỗi; `x-roles` và mã lỗi đã có.
- `Logger` được truyền thêm hai giá trị khóa (một thay đổi nhỏ ở `server.ts`).
- Chỉ phụ thuộc mới: `@google/adk` ở `apps/server`.

## Phụ thuộc giữa khối (kiểm bằng test import)

```text
apps/web ──HTTP──> routes (ai-routes.ts) ──> core/ai-assistant ──> core/menu-catalog (đọc)
                              │                      └──> core/table-sessions (getSession)
                              └──> server/ai (adapter, ADK, fetch)  [chỉ chỗ này chạm mạng]
core/ai-assistant KHÔNG import: shared-cart, ordering, kitchen-workflow, checkout, @google/adk, fetch
```

## Giao diện, nền tảng, tiền và thời gian (NFR9.7, NFR10.7, NFR11.7, NFR13.7)

Nút ≥ 44 px; hộp thoại có `role="dialog"`, bẫy tiêu điểm, Esc, `aria-live`; Safari iOS 17+, Chrome Android 13+; `formatMoney()`; cửa sổ hạn mức theo `Clock` UTC.

## Phạm vi ảnh hưởng

Thêm hai route, một khối lõi, một thư mục adapter, một thư viện, ba biến công khai và hai biến bí mật, và các thành phần web; không đổi lược đồ, chữ ký, sự kiện hay mã lỗi đã có. Hai thay đổi nhỏ ở mã dùng chung: `api()` (tùy chọn mới, mặc định không đổi) và dòng dựng `Logger` ở `server.ts`. Các Unit khác không phải sửa mã. U8 độc lập với U7 (Recommendations) và không dùng khối này.
