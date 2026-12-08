# Business Rules — U2 Session Access

Sources: [unit definition](../../../inception/units-generation/unit-of-work.md), [story map](../../../inception/units-generation/unit-of-work-story-map.md), [stories](../../../inception/user-stories/stories.md), [requirements](../../../inception/requirements-analysis/requirements.md), [component catalogue](../../../inception/domain-design/components.md), and [contracts](../../../inception/contract-design/contract-summary.md).

```yaml
rules:
  - id: BR2.1
    statement: Only an active manager account may open a service session or issue a QR credential.
    category: authorization
    applies_to: [StaffAccount, ServiceSession, QrCredential]
    trigger: Staff requests session opening or QR issuance.
    logic: IF the authenticated account is active and has role manager THEN allow the operation; otherwise reject it.
    violation_behaviour: Return an authentication or authorization error without changing state.
    source: [FR1, FR2, FR12, AC1.1.2]

  - id: BR2.2
    statement: Session labels are independent within a table and an active table cannot contain duplicate labels.
    category: constraint
    applies_to: [ServiceSession]
    trigger: A manager opens a session.
    logic: IF no non-closed session has the same tableId and label THEN create the session as open; otherwise reject the conflict.
    violation_behaviour: Return a conflict and preserve every existing session.
    source: [FR1, AC1.1.1]

  - id: BR2.3
    statement: Every QR credential belongs to one open session and expires 30 minutes after issuance.
    category: constraint
    applies_to: [QrCredential, ServiceSession]
    trigger: A manager issues or a guest redeems a QR credential.
    logic: IF the session is open and the credential is unrevoked and current time is before expiresAt THEN it may be redeemed for that session only.
    violation_behaviour: Reject expired, revoked, unknown, or ineligible credentials without creating a grant.
    source: [FR2, AC1.2.1, AC1.2.2]

  - id: BR2.4
    statement: Guest access is isolated to the session bound to its grant.
    category: authorization
    applies_to: [GuestGrant, ServiceSession]
    trigger: A guest reads or mutates session-owned data.
    logic: IF the grant is active and its sessionId exactly equals the requested resource sessionId THEN continue; otherwise reject the request.
    violation_behaviour: Return a forbidden or unauthenticated response and reveal no data from the other session.
    source: [FR2, FR12, NFR3, AC1.2.3]

  - id: BR2.5
    statement: Checkout state changes guest authority for only the affected session.
    category: policy
    applies_to: [GuestGrant, ServiceSession]
    trigger: Checkout begins, is cancelled, or completes.
    logic: In one atomic boundary, IF checkout begins THEN suspend active grants and set suspendedByCheckoutId to that checkout; IF checkout is cancelled THEN restore only grants whose suspendedByCheckoutId matches it and clear the suspension fields; IF checkout completes THEN revoke all grants for that session and clear suspension fields.
    violation_behaviour: Roll back the state change so session state and grants cannot disagree.
    source: [FR7, FR9, NFR3]

  - id: BR2.6
    statement: Staff permissions are enforced on the server for every protected operation.
    category: authorization
    applies_to: [StaffAccount]
    trigger: Any staff-authenticated request reaches a protected operation.
    logic: IF the authenticated account is active and its explicit permission set contains the operation permission THEN continue; otherwise reject it. Role defaults are manager = session.open, qr.issue, checkout.begin, checkout.cancel, checkout.approve, menu.manage, venue.manage; server = order.on_behalf, checkout.begin, checkout.cancel, checkout.approve; kitchen = kitchen.read, kitchen.update.
    violation_behaviour: Return a generic authorization failure and do not disclose protected data.
    source: [FR5, FR6, FR7, FR10, FR12]

  - id: BR2.7
    statement: Demo seed data is repeatable and contains one active account per staff role without storing plain-text credentials.
    category: policy
    applies_to: [StaffAccount, ServiceSession, QrCredential, GuestGrant]
    trigger: A developer or tester runs the documented database seed task.
    logic: IF records with stable demo identifiers already exist THEN reconcile them to the documented fixture state; otherwise create them, while deriving credential digests from local seed inputs.
    violation_behaviour: Fail the seed task clearly and leave existing non-demo records untouched.
    source: [FR12, NFR3, NFR4]
```

## Rules summary

| Rule | Summary |
|---|---|
| BR2.1 | Managers alone open sessions and issue QR credentials. |
| BR2.2 | Session labels cannot collide among active sessions at one table. |
| BR2.3 | QR credentials are session-bound and valid for 30 minutes. |
| BR2.4 | Guest access cannot cross session boundaries. |
| BR2.5 | Checkout suspends, restores, or revokes only the affected session's grants. |
| BR2.6 | Every staff action is authorized on the server. |
| BR2.7 | Demo fixtures are repeatable, role-complete, and do not persist plain-text passwords. |

