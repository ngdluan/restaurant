# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u2-staff-shop-floor?

- Builds: quản trị nhân sự (A1), thông tin quán và logo (M8), thiết lập bàn (M7), hộp thoại "Session expired", dòng liên hệ ở C6, cùng các thay đổi lên U1 mà chúng cần (giới hạn thân theo route, đườn...
- Adds: cột `shop_settings.logo_mime`, cột `shop_settings.logo_version`, cột `dining_table.name_key`, chỉ mục duy nhất `dining_table_active_name_key` (thay `dining_table_active_name`); thư mục `data/...
- Touches: `packages/{contracts,db,core,ui}/`, `apps/server/`, `apps/web/`, `scripts/{db-migrate,demo,public-env.txt}`, `.env.example`, `test/setup.ts`
- Tests: khoảng 70 test `bun test`: unit theo từng khối, integration qua HTTP cho route quản trị, giới hạn thân, `/uploads`, thu hồi SSE và migration; mở rộng e2e lát cắt của U1
- Already changed before you approved (22 files): .turbo/cache/1ac87f05c4c5b075-manifest.json, .turbo/cache/1ac87f05c4c5b075-meta.json, .turbo/cache/1ac87f05c4c5b075.tar.zst, .turbo/cache/231f6a7271f28e63-manifest.json, .turbo/cache/231f6a7271f28e63-meta.json, .turbo/cache/231f6a7271f28e63.tar.zst, .turbo/cache/7132b67c86720878-manifest.json, .turbo/cache/7132b67c86720878-meta.json, .turbo/cache/7132b67c86720878.tar.zst, .turbo/cache/9b400c901c53a8b4-manifest.json (and 12 more).

Full plan: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:3cf1afbb9f40ae4f671742cb204a740c62c445d8a5c6825584efdbc35671bddf
[Planned Source]: 2b5794983e51f4403c816c3776d05d590b48a3ca0645533185c1514bece88848

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
