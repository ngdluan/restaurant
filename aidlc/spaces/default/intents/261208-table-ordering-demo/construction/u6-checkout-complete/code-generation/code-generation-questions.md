# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u6-checkout-complete?

- Builds: hoàn thiện checkout cho Staff: màn M3 hai bước (xem hóa đơn, chọn xử lý món chưa phục vụ: Take away / Cancel), `applyCheckoutDecisions` (C14), `unservedItemIds` trong preview, kiểm `expecte...
- Touches: `packages/{contracts,core}/` (checkout, kitchen-workflow, wiring), `apps/server/src/api/{routes,pipeline}.ts`, `apps/web/src/{lib/checkout.ts,routes/_staff.m3.$sessionId.tsx,components/che...
- Tests: khoảng 50 test `bun test` (quyết định, rollback bằng điểm chèn lỗi, ma trận mọi route sau checkout, chạy đua, e2e ca làm việc, giao diện M3); chạy lại toàn bộ test U1–U8

Full plan: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u6-checkout-complete/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u6-checkout-complete/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:65b461d58e499919cbd39fd754a09f272cdbc760ee64dab131d4d28a2096bcb8
[Planned Source]: ff2a527076972127b73cb641fa3255e818674e8bf1707c27678636c3a6e9f7d5

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
