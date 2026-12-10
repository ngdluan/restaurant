<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T11:40:00Z — Q1 B + Q11 (single-use QR) contradicted "enter within 15 min, multi-device"; resolved via follow-up Q15 A: single-use join token, 15-min expiry, invite QR from joined device.
- 2026-12-08T11:40:00Z — Q7 free text read as: super admin = seeded init account, immutable role, manager powers + account admin; follow-up Q14 A settled who creates Waiter/Kitchen.
- 2026-12-08T11:40:00Z — Q13 "lùi là bình thường" + remake read as one-step rollback for any status and a Remake action (Ready/Served -> Cooking, no charge).
- 2026-12-08T11:40:00Z — Kanban card column = lowest status of non-cancelled items (assumption A5) to reconcile per-item status with per-order cards.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T11:40:00Z — new backlog deltas (tax/fees config, configurable Most Ordered, order notes, split bill, ingredient-based stock) recorded in requirements.md section 6 rather than editing the approved intent-backlog.md.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T11:40:00Z — shared cart uses last-write-wins (A4) instead of conflict resolution; acceptable at single-table scale, keeps Must scope feasible.
- 2026-12-08T11:40:00Z — RQ8 undecided: password reset/lock placed as Could (FR1.8) to protect the <2-week Must scope.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T11:40:00Z — Must scope (FR1–FR10, FR15) remains large for one person under 2 weeks; delivery planning must sequence the walking skeleton first. Cart sync mechanism and SSE event sequencing deferred to design stages.
