# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-10
- Commit: 3f470dfea405a9f9e9a46823747b9efad9bb5f56
- Breadth: focused (bảng bếp K1); store cũ (full, intent qr-localhost-link) được hợp nhất, phần ngoài vùng phân tích giữ nguyên.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: kitchen-kanban-redesign
fingerprint: b49adc09b1e582f22c994a8df744bfddb27de417
analyzed:
  paths:
    - apps/web/src/components/kitchen/
    - apps/web/src/lib/kitchen.ts
    - apps/web/src/routes/_staff.k1.tsx
    - apps/web/src/realtime/
    - apps/server/src/
  components:
    - apps/server
    - apps/web
shallow:
  paths:
    - ./
    - packages/contracts/
    - packages/core/src/kitchen-workflow/
    - packages/db/src/schema/
    - packages/ui/src/
    - apps/web/test/
    - apps/server/test/
```
