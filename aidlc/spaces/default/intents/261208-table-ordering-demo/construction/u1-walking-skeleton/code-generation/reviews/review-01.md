## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/code-generation/code-generation-plan.md > Step 1 (ticked `[x]`) and spikes/RESULTS.md | Step 1 "Spike S1–S4" is ticked done, but only S1 passed. S2 and S3 were never run (no API keys in `.env`). S4 is deferred. The note added after approval mentions only S4. The team rule says the skeleton starts after S1–S4 are verified, and the DeepSeek-to-Google fallback (S3) is still undecided. The person's recorded decision covers S4 only. | Record the person's explicit decision for S2 and S3, or split Step 1 so the plan does not show those spikes as done. Keep "S4 on two phones through the tunnel, plus load-demo" as a visible blocker before the skeleton checkpoint at Bolt 4. | New |
| R-02 | Minor | scripts/scan-secrets.ts and `bun run verify` output | `verify` is green with "scan-secrets: ok (0 secret values checked)" because there is no `.env`. The secret check was therefore vacuous, and the green result gives false assurance. | Print a warning, or fail in strict mode, when `.env` is missing or yields zero secrets. State in `unit-test-instructions.md` that the scan only means something with a real `.env`. | New |
| R-03 | Minor | packages/core/src/kitchen-workflow/index.ts > `assertSessionOpen` field (default `() => {}`), wired in packages/core/src/index.ts | The session-open guard on kitchen cancel defaults to a no-op. If someone builds KitchenWorkflow without the wiring, the check is skipped and post-checkout cancels (BR8.5) would pass. Today the wiring is correct and tested. | Make the guard a required constructor dependency, or throw when it is unset, so it cannot fail open. | New |
| R-04 | Minor | packages/core/src/staff-access/index.ts > `login` | A locked username returns early, before any password hash is computed. A locked user therefore answers faster than an unknown or wrong-password user. The response body is identical (BR1.1) but the timing differs. | Run the dummy hash on the locked path too, or accept and document the difference for the demo. | New |
| R-05 | Minor | apps/web (screens C1–C6, K1, W1, A1, M1–M3); code-summary.md > Test | No browser or UI tests exist. The business-rule coverage is on the server side and in the client realtime tests (`merge.ts` and `client.ts`: dedupe, epoch and gap resync, reconnect backoff). The screens themselves are verified only by type-check, build and SSR. NFR8.1 and NFR8.2 are honestly marked `Deferred` in traceability.json. | Do the manual phone pass together with S4. List the screens and the checks to run in `unit-test-instructions.md`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `bun run verify` (Biome, tsc, bun test, turbo build, scan-secrets) | Exit 0. Build is "FULL TURBO" (cached). scan-secrets checked 0 values. | Matches the build report (113 tests, per the build). The cached build and the empty secret scan are noted above. |

### Summary

Code and design agree for the skeleton slice. I read these paths and found them sound: BR8 checkout (one transaction, fingerprint, session close, invalidation of unused codes), re-reading the actor inside `BEGIN IMMEDIATE` (NFR5.1), the savepoint rules for idempotency (2xx stored, 4xx stored, 5xx rolled back, raw QR never stored), single-use QR with a conditional update, SHA-256 token hashing, the Origin check, the realtime bus (publish after commit, per-channel seq, epoch, 15 s ping, snapshot in one read transaction) and log redaction. The one real concern is that Step 1 is ticked "done" while S2, S3 and S4 are unverified, which is a process gap and not a code defect. It should be recorded explicitly, and S4 must stay a blocker before the slice is confirmed. Verdict is READY because there are no Critical findings and only one Major.
