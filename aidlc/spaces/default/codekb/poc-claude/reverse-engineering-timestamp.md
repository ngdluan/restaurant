# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-10
- Commit: cef6f500617daf23ae89d02b76a111c2990dadf4
- Breadth: focused (chế độ chạy dev/build/start/migrate cho intent dev-prod-modes); store cũ ở trạng thái STALE (intent kitchen-kanban-redesign) được hợp nhất, prose ngoài vùng phân tích giữ nguyên, vùng phân tích cũ chuyển sang shallow.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: dev-prod-modes
fingerprint: fda8afb781247d537411c6ac91ae5535a7535e3b
analyzed:
  paths:
    - package.json
    - apps/server/package.json
    - apps/web/package.json
    - apps/server/src/main.ts
    - apps/server/src/server.ts
    - apps/server/src/web.ts
    - apps/server/src/config.ts
    - apps/server/src/bootstrap.ts
  components:
    - apps/server
    - apps/web
shallow:
  paths:
    - ./
    - apps/server/src/api/
    - apps/server/src/ai/
    - apps/server/src/realtime/
    - apps/web/src/components/kitchen/
    - apps/web/src/lib/kitchen.ts
    - apps/web/src/routes/_staff.k1.tsx
    - apps/web/src/realtime/
    - apps/web/vite.config.ts
    - scripts/
    - packages/db/
    - packages/contracts/
    - packages/core/src/kitchen-workflow/
    - packages/db/src/schema/
    - packages/ui/src/
    - apps/web/test/
    - apps/server/test/
```
