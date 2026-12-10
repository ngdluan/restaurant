<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-08T10:30:00Z — Q1 free text read as device split (customer+waiter phone, kitchen landscape big screen, manager/admin desktop) plus a NEW self-order kiosk idea; kiosk confirmed to backlog BL-03 via follow-up Q9.
- 2026-12-08T10:30:00Z — Q7 tablet layout read as responsive wide layout of the customer screen (confirmed Q11 A), not fixed in-store devices.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-08T10:30:00Z — approved intent-backlog.md not edited; scope deltas (checkout unserved-item resolution in IB-07, often-ordered-together in IB-13, voice + waiter quick order as Could, BL-03/BL-06 extensions, one shop per instance) listed in wireframes.md section 5 for Requirements Analysis.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-08T10:30:00Z — Q8 accessibility left undecided by user; adopted baseline (shadcn defaults, 44px targets, per-screen A11y notes) as confirmed assumption rather than committing to WCAG AA audit, given the under-2-week timeline.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-08T10:30:00Z — QR TTL and regenerate behaviour, who marks Served (waiter vs kitchen), kitchen status rollback, admin reset password/lock, Most Ordered rule: defer to Requirements Analysis. 'Wait' at checkout assumed to cancel the checkout attempt.
