# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u3-menu-catalog?

- Builds: quản lý nhóm món (M4), món (M4, M5, ảnh local), nguyên liệu (M6), bật tắt Hidden và Sold out, giá gốc và % giảm tự tính, kcal, Best Pick; thẻ món đầy đủ ở C1 và dòng Ingredients ở C2; cùng ...
- Adds: cột `category.name_key`, `dish.name_key`, `ingredient.name_key`; chỉ mục duy nhất `category_active_name_key`, `dish_active_name_key`, `ingredient_name_key` (thay `ingredient_name_unique`); ti...
- Touches: `packages/{contracts,db,core,ui}/`, `apps/server/`, `apps/web/`, `scripts/{db-migrate,demo,latency-report}.ts`, các fixture của test U1 và U2 chèn dữ liệu menu trực tiếp; `HARD_BODY_CAP` t...
- Tests: khoảng 90 test `bun test`: unit theo từng khối (`discountPct`, khóa tên, MenuCatalog), integration qua HTTP cho route quản trị, giới hạn thân, `/uploads`, SSE `dish.availability_changed`, mi...
- Already changed before you approved (94 files): .turbo/cache/0e2aefa021311d7b-manifest.json, .turbo/cache/0e2aefa021311d7b-meta.json, .turbo/cache/0e2aefa021311d7b.tar.zst, .turbo/cache/0f3093932f798cc8-manifest.json, .turbo/cache/0f3093932f798cc8-meta.json, .turbo/cache/0f3093932f798cc8.tar.zst, .turbo/cache/10acb474cdb411be-manifest.json, .turbo/cache/10acb474cdb411be-meta.json, .turbo/cache/10acb474cdb411be.tar.zst, .turbo/cache/11c033d5bbaa3cc6-manifest.json (and 84 more).

Full plan: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u3-menu-catalog/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:11dfd509f5e766cb0a8eb2b055419f19f50b67c74e1eedee16e220cfc054e8c3
[Planned Source]: cf68765c193e891346a8c9b1adee235ea8231e5c8fb44856e08e4cb27155d897

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
