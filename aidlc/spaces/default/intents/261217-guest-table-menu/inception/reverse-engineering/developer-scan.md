## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/guest-header.tsx
  - apps/web/src/components/waiter/InviteQrDialog.tsx
  - apps/web/src/components/invite-view.tsx
  - apps/web/src/components/popover.tsx
  - apps/web/src/components/overflow-menu.tsx
  - apps/web/src/routes/_guest.tsx
  - apps/web/src/routes/_guest.c7.tsx
  - apps/web/src/lib/join-store.ts
  - apps/web/src/lib/guest.ts
  - apps/web/test/guest-header.test.tsx
  - apps/server/src/api/routes.ts
  - packages/core/src/table-sessions/
  - packages/contracts/src/schemas.ts
  - packages/ui/src/field.tsx
- **Skimmed only**: apps/web/src/routes/join.$code.tsx, apps/web/src/lib/api.ts, apps/web/src/lib/shop.tsx, apps/web/test/home-invite.test.tsx, apps/web/src/components/ (other files), packages/ui/src/components.tsx
- **Left out**: node_modules, build outputs, caches; AI-DLC install dirs (.claude/, aidlc/)

### Packages Found
- apps/web — app — TypeScript/React (TanStack Router, Bun test) — ordering UI for guests and staff
- apps/server — app — TypeScript — HTTP API + SSE
- packages/core — library — TypeScript — domain services (table-sessions)
- packages/contracts — library — TypeScript (TypeBox) — schemas shared client/server
- packages/ui — library — TypeScript/React — primitives (Button, Dialog, Card, Banner)
- packages/db — library — Drizzle/SQLite schema

### Build System
- **Type**: Bun workspaces
- **Config Files**: root package.json, biome.json, tsconfig
- **Build Dependencies**: apps -> @app/core, @app/contracts, @app/ui, @app/db

### APIs Discovered
- REST — apps/server/src/api/routes.ts — `POST /sessions/{sessionId}/join-codes` (auth: "any"), `GET/POST /join/{code}`, `POST /sessions`

### Frameworks & Libraries
- React + TanStack Router — file routes — routing
- qrcode — QR data URL drawn client-side from joinUrl
- lucide-react — icons
- @app/ui Dialog (native `<dialog>`) — modal; hand-written Popover/OverflowMenu in apps/web — dropdown menus

### Test Coverage
- **Test Directories**: apps/web/test, apps/server/test
- **Test Frameworks**: bun test (renderToStaticMarkup style for web components)
- **Coverage Config**: absent (by team choice)

### Code Quality Indicators
- **Linting**: Biome (biome.json), tsc strict
- **CI/CD**: none (local check command)
- **Documentation**: JSDoc comments with BR/FR references on components

### Technical Debt Signals
- `/c7` invite page (_guest.c7.tsx) duplicates the create-code + QR + countdown logic of InviteQrDialog.tsx; no link in the guest nav points to /c7.
- Join code state is kept in sessionStorage by session (`saveJoin/loadJoin`), used by staff only.

## Handoff Summary
- **Intent-relevant finding**: A guest device may already create invite codes for its own session. `POST /sessions/{sessionId}/join-codes` is `auth: "any"` (apps/server/src/api/routes.ts ~L435) and `createJoinCode` refuses only a device whose `actor.sessionId !== sessionId` (packages/core/src/table-sessions/index.ts L213-217). `_guest.c7.tsx` already calls it with `guest.sessionId`. So no server/contract change is needed. `InviteQrDialog({sessionId,label,onClose})` takes only sessionId and label, calls the same endpoint and reuses `InviteView`, so it can be reused as is from the guest header. `GuestHeader` (guest-header.tsx) takes only `tableLabel`; the table name is a non-interactive `<span data-testid="guest-label">`; sessionId is available in `_guest.tsx` (`info.sessionId`) and via `useGuest()`. Dropdown: `Popover`/`PopoverContent` (popover.tsx) and `OverflowMenu` (overflow-menu.tsx, but its trigger is a "..." icon button) exist; a new trigger on the label needs Popover directly.
- **Risks / follow-up**: guest-header.test.tsx uses `renderToStaticMarkup` of `<GuestHeader tableLabel=... />` with no router/session props, so adding a required prop or hook that needs GuestContext would break it; keep sessionId optional or add the dropdown in a child. `InviteQrDialog` loads `loadJoin(sessionId)` from sessionStorage (staff cache) and calls `saveJoin`, harmless for guests. Each opening creates a real code (rate limit 10 a minute per comment in c7). The Dialog is a native `<dialog>` that is `fixed` in layout; the header is `sticky z-10`, so mount the dialog outside the Popover's DOM (Popover closes on mousedown outside).
