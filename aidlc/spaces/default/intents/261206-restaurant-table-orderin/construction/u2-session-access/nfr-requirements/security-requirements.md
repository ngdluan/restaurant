# Security Requirements — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| ID | Requirement | Verification |
|---|---|---|
| NFR2.1 | The deployed session-access routes are served only through the trial HTTPS origin, with `Secure` cookies and same-origin CSRF enforcement preserved. | U5 device/network acceptance verifies certificate validity, cookie attributes, login, session creation, and QR redemption on the final URL. |
| NFR3.1 | Every protected endpoint validates an active staff account and the explicit operation permission on the server; UI visibility never grants authority. | Integration tests cover each allow/deny cell in the manager/server/kitchen permission matrix. |
| NFR3.2 | Guest authority is bound to exactly one session, and a 1-A grant cannot read, mutate, or infer protected 1-B resources. | Cross-session negative tests for every guest-protected read and write route. |
| NFR3.3 | Raw passwords, QR tokens, guest tokens, and credential digests are never written to logs or persisted where only a digest is required. | Log-capture tests and schema inspection; seeded passwords exist only in local configuration and the testing README. |
| NFR3.4 | Staff and guest cookies are integrity-protected, `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` on HTTPS. Every authenticated mutation requires matching same-origin and CSRF proof. | Browser/API tests inspect cookie attributes and reject missing/incorrect CSRF or origin values. |
| NFR3.5 | In every non-test runtime, five failed login attempts for the same normalized-username digest and source-address pair within five minutes trigger a 15-minute throttle. Further attempts receive `429` with `Retry-After`; unknown-user and wrong-password attempts are counted identically and return the same body before throttling. | Integration test exceeds the threshold for known and unknown usernames, checks identical pre-throttle bodies, verifies `429`/`Retry-After`, and advances the clock through recovery. |
| NFR3.6 | QR credentials expire 30 minutes after issuance according to server time, cannot be redeemed after revocation, and reveal no session detail on failure. | Boundary tests immediately before/after expiry plus revoked/unknown-token tests. |
| NFR3.7 | Demo credential values are explicitly marked local-only and must be overridden outside local/test environments. | Startup or seed validation refuses documented demo defaults when the environment is not local/test. |

No personal guest information is collected in this unit. Authentication and authorization events may record account identifier, role, operation, session identifier, result, time, and correlation identifier only.

