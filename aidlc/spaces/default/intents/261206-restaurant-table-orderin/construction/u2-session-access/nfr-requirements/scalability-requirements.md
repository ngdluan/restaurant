# Scalability Requirements — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| ID | Requirement | Measurement |
|---|---|---|
| NFR4.1 | The local MVP supports at least 10 simultaneous browser clients across manager, server, kitchen, and guest roles without violating session isolation or the NFR1.1 latency target. | Mixed-role load scenario with two active sessions and concurrent QR redemption/read operations. |
| NFR4.2 | Stable demo identifiers and idempotent seed reconciliation keep record counts bounded across repeated seed runs. | Run the seed task three times and assert unchanged counts and identifiers for all fixture tables. |

The MVP uses one application instance and one local database. Horizontal scaling is outside this unit; any later multi-instance design must replace process-local session/event coordination before claiming equivalent behavior.

