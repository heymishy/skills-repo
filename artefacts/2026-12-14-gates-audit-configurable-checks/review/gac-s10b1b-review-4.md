# Review Report: Cache an organisation's rule file, check each person can reach it, and refresh — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F, G, H — N/A
**Outcome:** PASS (no HIGH; three MEDIUM)

## Review diff against runs 1 to 3

| Earlier finding | Status in run 4 |
|---|---|
| 1-M1 cache semantics, 2-L6 single flight | Resolved in the bullets and AC1 to AC6; single flight now has a new defect (4-M1). |
| 2-M2 "tightening never lags" | Resolved (lag paragraph is honest). |
| 2-M7 CSRF, cross-tenant | Resolved: AC13, AC14. Verified `_csrf.csrfGuard` is what `handlePostGateConfirm` uses. |
| 3-M4 shared cache hides a person's lack of access | Resolved in design (per-person 60 second record, AC7 to AC9); three gaps remain (4-M1 to 4-M3). |
| 3-L1, 3-L4, 3-M5 | Resolved (AC15; the button belongs to gac-s10b2b and no AC depends on it). |

Claimed but not resolved: none outright.

## HIGH findings

None.

## MEDIUM findings

- **[4-M1]** C / E — Single flight shares one read across people with different tokens. "Concurrent misses for one key share one read" and AC5 (ten concurrent resolutions, one adapter call). The read uses the first caller's token. Scenario A: the first caller cannot read the repository, so nine colleagues who can are all told `unreadable` and refused. Scenario B: the first caller can read; the waiters receive the text without their own reachability check, which the cache-hit path would have made. Fix: waiters run the cache-hit path (reachability record or listing) after the shared read; a shared `unreadable` result is not handed to waiters, each retries with their own token (once).
- **[4-M2]** C — The class returned when the reachability listing fails is unstated. AC7 asserts only state `unreadable` and no text. gac-s10b1c's message needs a class (`repository-not-visible` for a 404, `fetch-failed`, `timeout`); say it is the class of the listing failure and assert it.
- **[4-M3]** E — The reachability record is keyed on `login`. The handler elsewhere uses `req.session.login || ''`, so a session with no login collapses to one shared key, and one such person's success would vouch for all. Say that an empty login never writes or reads a record (always list).

## LOW findings

- **[4-L1]** E — The refresh limit is per product, 30 seconds. A person with no repository access can post refreshes and consume the window (does a failed refresh count?); and any signed-in person, including a viewer role, can refresh (`server.js` applies `requireNonViewer` to gate-confirm). State that a failed refresh does not start the window and decide viewer access.
- **[4-L2]** C — Design judgement on the per-person 60 second check: sound and cheap enough (one listing per person per product per minute, per process), and it keeps the owner's option 2 honest. Weaknesses: the check proves access to the repository, not to the file; a transient GitHub failure on the listing refuses a person with a warm cache; with several machines the record is per process, so the cost multiplies. A conditional request on the file with the cached validator would give the access check and freshness together (and 304 answers do not count against GitHub's rate limit) but needs the reader to expose headers; note it as the likely replacement, not a change now.
- **[4-L3]** C — AC1 to AC4 and AC12 do not say whose token the second read uses; say the caller's.
- **[4-L4]** D — The injectable clock (`setClock`) governs entries and records, but the 1500 ms deadline uses the real clock; AC8 and AC2 are therefore testable, deadline tests need the fake server (stated in gac-s10b1a).

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold |
| Completeness | 4 | PASS |

Category E: ADR-025 and ADR-020 not named (see gac-s10b1a 4-L3). Route is registered in `server.js` and handled in `routes/gates.js` (file exists, verified).

## Feasibility, sizing, isolation

15 ACs: a cache with three data structures and a rate-limited POST route; one pass. Isolation: keys include tenant, product, owner, repo (AC6 covers concatenation collisions); the 404 for another tenant's product is correct. Security: no token in keys.

## Readiness for /test-plan

Ready after named edits: 4-M1, 4-M2, 4-M3.

## Summary

0 HIGH, 3 MEDIUM, 4 LOW. **Outcome:** PASS.
