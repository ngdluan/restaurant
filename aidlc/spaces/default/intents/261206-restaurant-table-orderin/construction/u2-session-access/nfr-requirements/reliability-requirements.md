# Reliability Requirements — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| ID | Requirement | Verification |
|---|---|---|
| NFR3.8 | Concurrent creation of the same active table/session label produces exactly one session and one conflict response. | Two-request concurrency integration test plus persisted-record count assertion. |
| NFR3.9 | Checkout begin, cancellation, and completion update the session and affected guest grants atomically; cancellation restores only grants attributed to that checkout attempt. | Transaction rollback and competing-request tests around `suspendedByCheckoutId`. |
| NFR4.3 | A failed seed run does not delete non-demo data and can be retried to the documented fixture state. | Fault-injection seed test followed by a successful rerun and non-demo sentinel check. |
| NFR5.1 | After a client-side timeout, the UI reloads authoritative session state before enabling another mutation. | Browser test forces timeout and verifies reload-before-retry behavior. |
| NFR5.5 | When connectivity is lost, the session/QR UI shows a reconnecting state, disables mutations, and after reconnection reloads only the sessions and guest data authorized by the current staff permission or guest grant before returning to ready. | Browser test drops the connection, changes server state, restores connectivity, and verifies the reconnect indicator, protected reload, no cross-session data, and final authoritative state. |

For the local demo, recovery is restart plus database reuse. Backup, disaster recovery, and multi-zone availability are deployment concerns outside U2.

