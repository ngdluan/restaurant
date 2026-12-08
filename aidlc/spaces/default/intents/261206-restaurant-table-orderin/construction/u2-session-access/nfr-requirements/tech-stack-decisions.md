# Technology Stack Decisions — U2 Session Access

Sources: [functional specification](../functional-design/functional-spec.md), [business rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), and [contracts](../../../inception/contract-design/contract-summary.md).

| Area | Decision | Rationale and constraint |
|---|---|---|
| Language/runtime | TypeScript on the project's Bun-compatible runtime | Continues the approved monorepo constraint and existing U1 implementation. |
| API | Existing ElysiaJS application | Extends the current HTTP boundary without introducing another deployable service. |
| Web | Existing TanStack/React application | Reuses staff login and session-management surfaces. |
| Persistence | SQLite through the existing Drizzle model | One venue/demo instance; transactional uniqueness and grant transitions are required. |
| Credential hashing | Runtime-provided password hashing with per-record salt | Avoids storing plain credentials and keeps verification local. |
| Session transport | Integrity-protected `HttpOnly` cookies plus same-origin CSRF token | Matches the functional contract and browser-based demo. |
| Seed operation | Explicit repeatable CLI task with stable fixture identifiers | Supports deterministic testing and documented demo accounts without application-start side effects. |

The design adds no external identity provider, cache, message broker, or remote database. Those would increase operational complexity without satisfying an MVP requirement.

## Verification quality controls

| ID | Requirement | Measurement |
|---|---|---|
| NFR4.4 | U2 provides workspace-root commands for formatting check, lint, type check, build, unit/integration/browser tests, and the repeatable seed task; the same commands are suitable for the selected CI runner. | A clean checkout installs from the lockfile and runs every documented command successfully. |
| NFR4.5 | The assembled project's automated suite maintains at least 80% line coverage. The denominator is all authored TypeScript/TSX under `apps/api/src` and `apps/web/src`; generated route manifests, build output, declarations, and test files are excluded. | The full coverage command exits non-zero below 80% and publishes the file-level and total report. Unit-scoped tests do not weaken the project-wide threshold. |

