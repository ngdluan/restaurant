# Observability Requirements — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| ID | Requirement | Verification |
|---|---|---|
| NFR5.2 | Every failed login, denied permission, invalid/expired QR redemption, session-label conflict, and database failure emits one structured event with time, event code, outcome, and correlation identifier. | Capture logs for each failure path and assert required keys. |
| NFR5.3 | Security-sensitive fields are absent from logs: password, raw QR token, raw guest token, cookie value, CSRF token, and credential digest. | Automated redaction assertions scan captured structured events. |
| NFR5.4 | The API reports counts and latency distributions for login, session creation, QR issuance/redemption, and denied access in a form suitable for a local diagnostics view or later metrics export. | Integration test exercises each operation and inspects the diagnostics adapter. |

The demo requires structured application logs; distributed tracing and external alerting are not required until deployment topology is selected.

