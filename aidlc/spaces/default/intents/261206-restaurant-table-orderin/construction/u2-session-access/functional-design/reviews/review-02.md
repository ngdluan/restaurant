## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08T03:21:57Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/entities.md > StaffAccount; aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/rules.md > BR2.6 Staff permissions | The upstream Access model defines `StaffAccount.permissions`, and FR12 specifically requires the server role to receive order-on-behalf and checkout permissions, but the Unit model removes `permissions` and BR2.6 only says that an unspecified role may permit an operation. There is no role-to-operation matrix for manager, server, and kitchen, so independent implementations can authorize materially different actions. | Define the authoritative permission model and a complete role-to-protected-operation matrix, including session opening, QR issuance, order-on-behalf, checkout, and kitchen actions; align the `StaffAccount` fields and authorization workflow with that model. | Unresolved |
| R-02 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/entities.md > GuestGrant; aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/rules.md > BR2.5 Checkout suspends or revokes guest grants atomically | BR2.5 requires cancellation to restore only grants suspended by that checkout, but `GuestGrant` stores only `status`, `issuedAt`, and `revokedAt`. It has no suspension cause, checkout identifier, or prior-state evidence, so the design cannot distinguish a grant suspended by the current checkout from one already suspended for another reason. The required selective restoration is therefore not implementable from this model. | Add the state needed to attribute a suspension to a checkout attempt, or define an equivalent checkout-scoped grant transition record, and specify the atomic begin, cancel, and complete transition rules. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/functional-spec.md > Staff login, session opening, QR redemption, and guest authorization workflows | The upstream C1 contract leaves detailed request and response schemas, employee login, cookie handling, CSRF, concrete errors, and timeouts to Functional Design. The specification still describes these boundaries only in prose and does not define the login endpoint, payloads, returned session or cookie attributes, CSRF behavior, or operation-specific error envelopes. A developer cannot implement interoperable web and API clients without choosing these contract details independently. | Specify the complete C1 contract owned by this Unit: login and logout behavior, request and response schemas for session, QR, and guest-grant operations, staff and guest session transport, cookie attributes, CSRF controls, error envelopes and status mapping, and timeout behavior. | Unresolved |
| R-04 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/functional-spec.md > Unit scope coverage | The Unit contract explicitly assigns the table/session interface and expired-QR state to U2, but the design contains no component hierarchy, screen states, interactions, or frontend state ownership for those surfaces. The workflows do not establish how the UI opens or switches 1-A and 1-B, displays or refreshes QR credentials, or renders expiration and authorization failures, leaving the assigned screen work without an implementable design. | Add the frontend component and state design for the table/session and QR surfaces, including session selection, independent 1-A/1-B state, QR issuance and expiry behavior, loading and error states, and the API interactions that drive each transition. | Resolved (reviewer) |
| R-05 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u2-session-access/functional-design/functional-spec.md > Workflow 2 — Open sessions 1-A and 1-B; rules.md > BR2.2 | Session creation is specified as a separate uniqueness check followed by persistence, with no atomic boundary or authoritative conflict mechanism. Two concurrent requests for the same table and active label can both pass the check and create duplicates, violating BR2.2 and making session identity ambiguous. | Specify that active-label validation and creation occur atomically, including the concurrency-safe uniqueness mechanism and the `SESSION_LABEL_CONFLICT` result when competing requests race. | New |

> R-01 Reviewer note: `BR2.1` authorizes session opening and QR issuance by manager role, while `BR2.6` and the C1 operation table authorize those same operations by the account's explicit permission set. Because `StaffAccount.permissions` permits assignments independent of role, the design gives opposite answers for a non-manager granted `session.open` or `qr.issue`.

> R-02 Reviewer note: `GuestGrant.suspendedByCheckoutId` and `suspendedAt`, BR2.5, and the GuestGrant transitions now attribute suspension to one checkout and restore only grants suspended by that exact checkout.

> R-03 Reviewer note: Cookie, CSRF, timeout, and error behavior are now specified, but the success payload contract remains incomplete: `GET /api/v1/sessions` returns `SessionView[]` without defining `SessionView`, leaving clients and API implementers to guess its fields.

> R-04 Reviewer note: `frontend-components.md` now defines the table/session and QR hierarchy, per-session state, loading/conflict/error behavior, expiry transitions, guest redemption states, and API interactions.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| required-sections | PASS for `entities.md`, `rules.md`, `functional-spec.md`, and `frontend-components.md` | All applicable document-shape checks passed. |
| upstream-coverage | PASS with `reason: no upstream` in the standalone invocation | The standalone sensor did not resolve stage consumes; manual inspection confirmed every design artifact cites the passed unit, requirements, components, and contract sources. |
| linter | NOT APPLICABLE | The reviewed artifacts contain no JavaScript or TypeScript code outputs. |
| type-check | NOT APPLICABLE | The reviewed artifacts contain no TypeScript code outputs. |
| traceability | PASS: 0 gaps, orphans, missing rows, invalid entries, or invalid targets | All five mapped acceptance criteria resolve to existing BR targets, and BR2.5–BR2.7 have reverse explanations. |

### Summary

Checkout attribution and the frontend design are now implementable, and traceability passes. The design remains not ready because authorization has two conflicting authorities, one response type is unresolved, and concurrent session creation can violate its defining uniqueness invariant.
