# Functional Specification — U2 Session Access

Sources: [unit definition](../../../inception/units-generation/unit-of-work.md), [story map](../../../inception/units-generation/unit-of-work-story-map.md), [stories](../../../inception/user-stories/stories.md), [requirements](../../../inception/requirements-analysis/requirements.md), [component catalogue](../../../inception/domain-design/components.md), and [contracts](../../../inception/contract-design/contract-summary.md).

This unit completes the session and access responsibilities of `US1.1` and `US1.2`: two groups may share a physical table without sharing authority or data, staff actions are role-checked, and QR access has an explicit 30-minute issuance window.

## Workflow 1 — Staff login

1. Staff submits a normalized username and credential.
2. The system locates an active `StaffAccount` without revealing whether a username exists.
3. The submitted credential is checked against the persisted digest.
4. On success, the system creates a time-limited authenticated staff session containing the account identifier and role.
5. The authenticated session also carries a server-resolved permission set; later operations authorize by permission, not by UI visibility.
6. On failure, the system returns one generic login error and creates no session.
7. Every later protected operation re-checks the authenticated account and permission using BR2.1 or BR2.6.

## Workflow 2 — Open sessions 1-A and 1-B

1. An authenticated manager selects table 1 and supplies the label 1-A or 1-B.
2. The system checks BR2.1 and confirms the table exists.
3. The system checks BR2.2 against non-closed sessions at that table.
4. The new `ServiceSession` is persisted as `open`, with its opening account and time.
5. Opening 1-B never changes 1-A; both remain independently addressable by identifier and label.

## Workflow 3 — Issue and redeem a QR credential

1. An authenticated manager requests a QR credential for an open session.
2. The system creates a high-entropy token, persists only its digest, and sets expiry to 30 minutes after issuance.
3. The raw token is returned once as a session-specific QR URL.
4. A guest presents the token; the system checks digest equality, expiry, revocation, and session state under BR2.3.
5. On success, the system creates an active `GuestGrant` bound to that session and returns a protected guest session.
6. On failure, no grant is created and the response does not disclose token or session details.

## Workflow 4 — Authorize guest data access

1. A guest request resolves its `GuestGrant`.
2. The system verifies that the grant is active.
3. The system derives the owning `sessionId` of the requested data.
4. Under BR2.4, access continues only when both identifiers match exactly.
5. A request from 1-A for 1-B data is rejected before any resource body or existence detail is returned.

## Workflow 5 — Seed a complete local test dataset

1. The documented seed task accepts local-only credentials for manager, server, and kitchen demo accounts.
2. It creates or reconciles stable role accounts, table 1, representative sessions 1-A and 1-B, menu fixtures, and representative session-owned data needed by the currently implemented flows.
3. Credential digests are derived before persistence; the README lists the local test usernames and the configured demo password values, never a persisted digest.
4. Re-running the seed task reaches the same fixture state without duplicating stable records and without deleting non-demo data.
5. The README explains how to migrate, seed, start the application, and sign in to each staff surface.

## Staff permission matrix

| Protected operation | Manager | Server | Kitchen |
|---|---:|---:|---:|
| Open a service session | Allow | Deny | Deny |
| Issue or refresh a QR credential | Allow | Deny | Deny |
| Submit an order on behalf of a guest | Deny | Allow when `order.on_behalf` is granted | Deny |
| Begin or cancel checkout | Allow | Allow when the corresponding checkout permission is granted | Deny |
| Approve checkout | Allow | Allow when `checkout.approve` is granted | Deny |
| Read the kitchen queue | Deny | Deny | Allow |
| Update kitchen preparation state | Deny | Deny | Allow |
| Manage menu availability or venue profile | Allow | Deny | Deny |

The seeded server account receives all three server permissions required for the demo: `order.on_behalf`, `checkout.begin`, `checkout.cancel`, and `checkout.approve`. UI action visibility follows this matrix, but the API is authoritative.

## C1 HTTP and authentication contract

All JSON responses use UTF-8. Successful mutations return the persisted representation. Protected write operations require a same-origin request and a valid CSRF token associated with the current staff or guest session.

| Operation | Request | Success | Authorization |
|---|---|---|---|
| `POST /api/v1/login` | `{ username: string, password: string }` | `200 { role, permissions }` and staff session cookie | Public; rate-limited by deployment policy |
| `POST /api/v1/logout` | Empty JSON body | `204` and expired staff session cookie | Authenticated staff |
| `GET /api/v1/csrf` | None | `200 { csrfToken }` and CSRF cookie | Public; token is bound to current session cookies |
| `GET /api/v1/sessions?tableId=...` | Table identifier query | `200 { sessions: SessionView[] }` | `session.open` or `qr.issue` |
| `POST /api/v1/sessions` | `{ tableId, label }` | `201 { id, tableId, label, status, openedAt }` | `session.open` |
| `POST /api/v1/sessions/{sessionId}/qr` | Empty JSON body | `201 { url, expiresAt }` | `qr.issue` |
| `POST /api/v1/guest-grants` | `{ token }` | `200 { sessionId, label }` and guest session cookie | Public with valid QR credential |
| `GET /api/v1/guest-grants/current` | None | `200 { sessionId, label, status }` | Active guest grant |

### Session transport and CSRF

- Staff and guest sessions use separate opaque, integrity-protected, `HttpOnly` cookies with `SameSite=Lax` and `Path=/`. They use `Secure` on HTTPS; local loopback development may omit `Secure` only because no HTTPS origin exists there.
- Staff sessions expire after eight hours. Guest sessions remain usable until their grant becomes suspended or revoked.
- The CSRF token is delivered as a separate integrity-protected cookie and response value, bound to the current staff/guest cookie pair. Every `POST`, `PUT`, `PATCH`, or `DELETE` request must supply it in `X-CSRF-Token` and present the configured same origin.
- Logout expires the staff session and issues a newly bound CSRF token before another authenticated mutation.

### Error envelope and status mapping

Every non-success response has `{ code: string, message: string, correlationId: string, details?: object }`. Messages do not reveal whether a username, QR token, session, or cross-session resource exists.

| Status | Codes | Meaning |
|---:|---|---|
| 401 | `UNAUTHENTICATED`, `LOGIN_FAILED`, `QR_INVALID` | No valid authority was established. |
| 403 | `FORBIDDEN`, `CSRF_INVALID`, `SESSION_SCOPE_MISMATCH` | Identity exists but the operation or session is not allowed. |
| 404 | `NOT_FOUND` | Authorized caller cannot find the addressed resource. |
| 409 | `SESSION_LABEL_CONFLICT`, `SESSION_NOT_OPEN`, `QR_EXPIRED` | Current state prevents the requested transition. |
| 422 | `INVALID_BODY` | Request shape or value is invalid. |
| 500 | `INTERNAL_ERROR` | Unexpected failure with no sensitive detail. |

Clients use a 10-second request timeout for these local MVP operations. A timed-out mutation is treated as unknown outcome and the client reloads authoritative session state before offering a retry. Login, QR redemption, and session creation are not automatically retried.

## State transitions

### ServiceSession

- `open` → `checkout`: authorized checkout begins; new guest ordering is blocked and grants are suspended.
- `checkout` → `open`: checkout is cancelled; grants suspended by that checkout are restored.
- `checkout` → `closed`: checkout is approved; grants are revoked permanently.
- `closed` has no outgoing transition in the MVP.

### QrCredential

- `issued` → `expired`: current time reaches `expiresAt`; no new grant may be created.
- `issued` → `revoked`: staff invalidates the credential or the session closes.
- Expired or revoked credentials remain unusable.

### GuestGrant

- `active` → `suspended`: checkout begins for its session; record `suspendedByCheckoutId` and `suspendedAt` in the same atomic change.
- `suspended` → `active`: that exact checkout is cancelled while the session remains open; restore only matching grants and clear both suspension fields.
- `active|suspended` → `revoked`: checkout completes or the session otherwise closes.
- `revoked` has no outgoing transition.

## Entity relationship view

```mermaid
erDiagram
  STAFF_ACCOUNT ||--o{ SERVICE_SESSION : opens
  TABLE ||--o{ SERVICE_SESSION : hosts
  SERVICE_SESSION ||--o{ QR_CREDENTIAL : issues
  SERVICE_SESSION ||--o{ GUEST_GRANT : authorizes
```

<!-- Text fallback: A staff account opens service sessions. A table hosts many service sessions. Each service session may issue many QR credentials and guest grants. -->

## Rules summary

- BR2.1 and BR2.6 enforce staff identity and role permissions on the server.
- BR2.2 preserves independent 1-A and 1-B session identity at one table.
- BR2.3 bounds new QR redemption to 30 minutes.
- BR2.4 prevents any guest request from crossing session boundaries.
- BR2.5 keeps checkout authority changes local to one session.
- BR2.7 makes the local testing dataset repeatable and documents demo access.

## Frontend ownership

The implementable component hierarchy, state ownership, independent 1-A/1-B presentation, QR expiry behavior, and API-driven transitions are defined in [frontend-components.md](./frontend-components.md). The API remains authoritative; the interface never grants access by hiding or showing controls alone.

## Error behaviour

- Invalid input produces a validation error with no state change.
- Missing or expired authentication produces an unauthenticated response.
- Authenticated but disallowed actions produce a forbidden response.
- Duplicate active labels, ineligible session state, and expired QR redemption produce conflict or invalid-credential responses appropriate to the operation.
- Database failure returns a non-success response and must not leave half-applied session/grant state.
- Logs may include a correlation identifier, operation, role, and session identifier, but never raw passwords, raw QR tokens, guest tokens, or credential digests.

