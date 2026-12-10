<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T11:15:00Z — Q2 free text "cứ commit vào nhánh claude là được" read as: commit directly on `claude`, no per-task branches, no squash; confirmed in summary.
- 2026-12-08T11:15:00Z — Q7 "công cụ nào tốt hợp thời hơn là ok" read as delegation; chose Biome (single fast format+lint tool, fits Bun); confirmed in summary.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T11:15:00Z — mvp default 80% coverage floor + CI before merge dropped by explicit person choice (Q5 B, Q8 A); gate replaced by local lint + type-check + test before commit. ci-pipeline stage (3.7) to be reported skipped when reached.
- 2026-12-08T11:15:00Z — integration branch `claude`, not org default `main` (repo has no `main`).

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T11:15:00Z — test-after without a coverage floor trades verifiable coverage for speed on a solo <2-week demo; mitigated by prioritising tests on success criteria (post-checkout rejection, SSE reconnect).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T11:15:00Z — Construction defaults use per-Bolt worktrees + squash-merge; "commit directly on claude" must be reconciled at Construction entry (e.g. serial execution). Push cadence not decided.
