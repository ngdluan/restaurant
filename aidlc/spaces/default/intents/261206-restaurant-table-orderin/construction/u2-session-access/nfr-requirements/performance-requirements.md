# Performance Requirements — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| ID | Requirement | Measurement |
|---|---|---|
| NFR1.1 | Login, session listing, session creation, QR issuance, and QR redemption complete within 500 ms at p95 under the demo load, excluding user network latency. | Run API integration tests with at least 200 operations per route against the local database and report p95. |
| NFR1.2 | The session board shows usable content within 2 seconds on the target phone and landscape tablet over the trial network. | Browser timing from navigation start to the first interactive session card, sampled on both device classes. |
| NFR1.3 | QR expiry presentation changes no later than 1 second after the displayed expiry instant; server redemption remains authoritative. | Browser timer test plus an API test at the expiry boundary. |
| NFR1.4 | Every primary login, session, and QR action is reachable and operable by keyboard alone with a visible focus indicator and programmatic label. | Browser accessibility test traverses and activates every primary control without pointer input and checks accessible names. |
| NFR1.5 | Session, QR, loading, expiry, authorization, and error states are communicated with text and semantics, never by color alone. | Automated accessibility assertions plus visual-state checks on phone and landscape tablet viewports. |

The MVP performance budget assumes one venue, up to 10 concurrently active client devices, and no remote service dependency on the session-access path.

