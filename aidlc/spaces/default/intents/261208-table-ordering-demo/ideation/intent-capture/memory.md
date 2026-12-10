<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T07:06:59Z — Q2 answered in free text ("quán chưa xác định cần có màn setting"); read as: target shop unknown, so shop branding must be configurable. Q12 then confirmed single-shop demo that must not block multi-shop later.
- 2026-12-08T07:06:59Z — Q7 selected only online payment; follow-up Q10 confirmed the original backlog items (inventory, reservations, SSO, in-store devices, advanced shop config, AI advisor) also stay out of v1, so the exclusion list combines both.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T07:06:59Z — Backlog order for the deferred items is not yet set; scope definition should rank them. Brief (docs/brief.md) also mentions role switching and permission management, which later requirements must settle for the demo's four roles.
