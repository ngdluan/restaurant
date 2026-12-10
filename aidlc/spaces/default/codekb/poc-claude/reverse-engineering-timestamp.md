# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-10
- Commit: 91becea9a396a7e08798ea2ed478cb23af9de8ad
- Breadth: focused (thẻ món bếp K1: nút theo thứ tự cột, icon lucide-react, cho intent kitchen-card-icons); store cũ ở trạng thái STALE (intent dev-prod-modes) được hợp nhất, prose ngoài vùng phân tích giữ nguyên, vùng phân tích cũ chuyển sang shallow.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: kitchen-card-icons
fingerprint: cce0cf9dd1ba84060ecc8d34deed26370ea02fda
analyzed:
  paths:
    - apps/web/src/components/kitchen/
    - apps/web/src/lib/kitchen.ts
  components:
    - apps/web
shallow:
  paths:
    - apps/web/src/
    - package.json
    - apps/server/package.json
    - apps/web/package.json
    - apps/server/src/main.ts
    - apps/server/src/server.ts
    - apps/server/src/web.ts
    - apps/server/src/config.ts
    - apps/server/src/bootstrap.ts
    - apps/server/src/api/
    - apps/server/src/ai/
    - apps/server/src/realtime/
    - apps/web/vite.config.ts
    - scripts/
    - packages/db/
    - packages/contracts/
    - packages/core/src/kitchen-workflow/
    - packages/ui/src/
    - apps/web/test/
    - apps/server/test/
```
