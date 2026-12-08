# Entity Model — U2 Session Access

Sources: [unit definition](../../../inception/units-generation/unit-of-work.md), [story map](../../../inception/units-generation/unit-of-work-story-map.md), [stories](../../../inception/user-stories/stories.md), [requirements](../../../inception/requirements-analysis/requirements.md), [component catalogue](../../../inception/domain-design/components.md), and [contracts](../../../inception/contract-design/contract-summary.md).

```yaml
entities:
  - name: StaffAccount
    description: A demo staff identity authenticated by username and credential, with server-enforced role permissions.
    attributes:
      - { name: id, logical_type: identifier, required: true, unique: true }
      - { name: username, logical_type: normalized-text, required: true, unique: true }
      - { name: credentialHash, logical_type: secret-digest, required: true, unique: false }
      - { name: role, logical_type: enum, required: true, unique: false, allowed_values: [manager, server, kitchen] }
      - { name: permissions, logical_type: set-of-enum, required: true, unique: false, allowed_values: [session.open, qr.issue, order.on_behalf, checkout.begin, checkout.cancel, checkout.approve, kitchen.read, kitchen.update, menu.manage, venue.manage] }
      - { name: active, logical_type: boolean, required: true, unique: false, default: true }
    constraints:
      - Usernames are compared using a canonical lowercase representation.
      - Plain-text credentials are never persisted.
      - Inactive accounts cannot create an authenticated staff session.
    relationships: []

  - name: ServiceSession
    description: An independent dining group served at a physical table.
    attributes:
      - { name: id, logical_type: identifier, required: true, unique: true }
      - { name: tableId, logical_type: identifier, required: true, unique: false, references: Table.id }
      - { name: label, logical_type: text, required: true, unique: false }
      - { name: status, logical_type: enum, required: true, unique: false, allowed_values: [open, checkout, closed], default: open }
      - { name: openedBy, logical_type: identifier, required: true, unique: false, references: StaffAccount.id }
      - { name: openedAt, logical_type: timestamp, required: true, unique: false }
    constraints:
      - The pair tableId and label is unique while a session is not closed.
      - Orders, guest grants, and checkout state are isolated by sessionId.
    relationships:
      - { target: Table, cardinality: many-to-one, direction: ServiceSession-to-Table }
      - { target: StaffAccount, cardinality: many-to-one, direction: ServiceSession-to-StaffAccount }
      - { target: QrCredential, cardinality: one-to-many, direction: ServiceSession-to-QrCredential }
      - { target: GuestGrant, cardinality: one-to-many, direction: ServiceSession-to-GuestGrant }

  - name: QrCredential
    description: A short-lived credential that can grant guest access to exactly one service session.
    attributes:
      - { name: id, logical_type: identifier, required: true, unique: true }
      - { name: sessionId, logical_type: identifier, required: true, unique: false, references: ServiceSession.id }
      - { name: tokenDigest, logical_type: secret-digest, required: true, unique: true }
      - { name: issuedAt, logical_type: timestamp, required: true, unique: false }
      - { name: expiresAt, logical_type: timestamp, required: true, unique: false }
      - { name: revokedAt, logical_type: nullable-timestamp, required: false, unique: false }
    constraints:
      - expiresAt is exactly 30 minutes after issuedAt for the MVP.
      - A raw QR token is returned only when issued and is never stored or logged.
    relationships:
      - { target: ServiceSession, cardinality: many-to-one, direction: QrCredential-to-ServiceSession }

  - name: GuestGrant
    description: A guest's server-validated authority to access one service session after redeeming a valid QR credential.
    attributes:
      - { name: id, logical_type: identifier, required: true, unique: true }
      - { name: sessionId, logical_type: identifier, required: true, unique: false, references: ServiceSession.id }
      - { name: tokenDigest, logical_type: secret-digest, required: true, unique: true }
      - { name: status, logical_type: enum, required: true, unique: false, allowed_values: [active, suspended, revoked], default: active }
      - { name: issuedAt, logical_type: timestamp, required: true, unique: false }
      - { name: suspendedAt, logical_type: nullable-timestamp, required: false, unique: false }
      - { name: suspendedByCheckoutId, logical_type: nullable-identifier, required: false, unique: false, references: Checkout.id }
      - { name: revokedAt, logical_type: nullable-timestamp, required: false, unique: false }
    constraints:
      - A grant authorizes only its own sessionId.
      - Suspending a grant records the checkout attempt that caused it.
      - Cancellation restores only grants whose suspendedByCheckoutId matches that checkout; completed checkout revokes them.
    relationships:
      - { target: ServiceSession, cardinality: many-to-one, direction: GuestGrant-to-ServiceSession }
```

## Entity summary

`StaffAccount` owns staff identity, a stable role, and an explicit permission set. `ServiceSession` separates groups such as 1-A and 1-B even when they share one physical table. `QrCredential` is the expiring invitation, while `GuestGrant` is the longer-lived session-scoped authority created after a successful scan. Checkout-caused suspension is attributable to one checkout attempt, and persisted credentials or guest tokens are digests only.

