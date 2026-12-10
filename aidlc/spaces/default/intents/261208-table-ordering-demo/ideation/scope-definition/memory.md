<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T07:45:00Z — Q5 free text ("làm dần theo user story, demo những story đã xong") read as: no pre-agreed cut list; ordering by MoSCoW + risk-first decides what ships first. Menu CRUD, shop settings, staff accounts kept Must since user chose them without a cut.
- 2026-12-08T07:45:00Z — Q9 read as ingredient catalogue + dish linkage in demo (Should, below dishes); stock/shortage stays in backlog BL-02.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T07:45:00Z — Must scope (IB-01..IB-12) is large for one person under 2 weeks; requirements/delivery planning should revisit. Manager vs super admin boundary, QR TTL, Most Ordered rule pending Requirements Analysis.
