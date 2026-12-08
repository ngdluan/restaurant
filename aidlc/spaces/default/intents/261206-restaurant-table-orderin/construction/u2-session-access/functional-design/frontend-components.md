# Frontend Components — U2 Session Access

Sources: [unit definition](../../../inception/units-generation/unit-of-work.md), [story map](../../../inception/units-generation/unit-of-work-story-map.md), [stories](../../../inception/user-stories/stories.md), [requirements](../../../inception/requirements-analysis/requirements.md), [component catalogue](../../../inception/domain-design/components.md), [contracts](../../../inception/contract-design/contract-summary.md), and [functional specification](./functional-spec.md).

## Component hierarchy

```text
StaffLoginPanel
SessionAccessPage
  TableSessionBoard
    SessionCard (one per 1-A / 1-B)
      SessionStatusBadge
      QrCredentialPanel
      PermissionActionBar
GuestQrLanding
  QrRedemptionState
  SessionEntrySummary
```

## Component responsibilities

| Component | Inputs | Owned state | Actions and outputs |
|---|---|---|---|
| `StaffLoginPanel` | Intended staff surface | Username, password, submit/error state | Logs in, then loads role and permissions. |
| `SessionAccessPage` | Authenticated staff session | Selected table, session collection, load/error state | Loads table sessions and coordinates create/refresh. |
| `TableSessionBoard` | Table and independent sessions | New-session form | Opens 1-A or 1-B without replacing the other. |
| `SessionCard` | One session view | No shared mutable state | Shows label/status and contains actions for that session only. |
| `QrCredentialPanel` | Session identifier and status | QR URL, expiry instant, issue/error state | Issues a QR, shows countdown, and changes to expired state at expiry. |
| `PermissionActionBar` | Current permissions and session state | None | Shows permitted actions; disabled states explain why, but API authorization remains authoritative. |
| `GuestQrLanding` | Raw QR token from route | Redemption and entry state | Redeems once, clears token from visible navigation state, and enters the bound session. |

## Session board states

- `loading`: keep the board skeleton visible and disable creation.
- `ready`: render 1-A and 1-B as separate cards keyed by session identifier.
- `creating`: keep existing cards usable while the new label submits; prevent duplicate submit.
- `conflict`: preserve the entered label and show the server's label-conflict message.
- `unauthorized`: remove protected data from view and return to staff login.
- `failed`: preserve the last confirmed board with a retry control; never synthesize a session.

Selecting a card changes only the focused session. QR state, errors, and expiry timers are stored per session identifier, so issuing or expiring 1-A cannot change 1-B.

## QR states and transitions

| State | Presentation | Transition |
|---|---|---|
| `none` | “Create QR” action when `qr.issue` is present | Issue request → `issuing` |
| `issuing` | Busy state; action disabled | Success → `active`; failure → `error` |
| `active` | QR image, session label, exact expiry time, countdown | Clock reaches expiry → `expired`; refresh → `issuing` |
| `expired` | QR hidden or visibly invalid, “Create new QR” action | Issue request → `issuing` |
| `error` | Clear error and retry; retain confirmed session card | Retry → `issuing` |

The client countdown is presentation only. Redemption always uses server time and may return `QR_EXPIRED` before the next visual tick.

## Guest redemption states

- `checking`: exchange the route token once; disable repeated submission.
- `accepted`: remove the raw token from the browser-visible route, show the exact session label, and continue to the ordering surface.
- `expired`: show that a new QR is required; do not retry automatically.
- `invalid`: show a generic invalid-code message with no session detail.
- `session-unavailable`: show that ordering is unavailable for this session.
- `network-error`: offer a manual retry because no grant was confirmed.

## API interactions

The page first obtains a CSRF token, then uses the contracts in `functional-spec.md` for login, session listing/creation, QR issuance, and QR redemption. Mutating calls include the CSRF header. A timeout triggers an authoritative reload before another mutation is offered. All interactive controls carry stable test identifiers, keyboard focus order, text labels, and text state in addition to color.

