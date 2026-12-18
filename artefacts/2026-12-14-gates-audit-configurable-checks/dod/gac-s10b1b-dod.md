# Definition of Done: Cache the organisation's rule file per organisation and repository, and let a person refresh it (gac-s10b1b)

**PR:** https://github.com/heymishy/skills-repo/pull/1208 | **Merged:** 2026-12-19 (merge commit d00fed1f47b5b7da75e31ca88e9d20afa6cab35b)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1b-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10b1b-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-19

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. The cache, the per-person reachability check and the refresh route are exercised by tests of the real code, run against doubles, the in-memory fake database and a local fake server. Nothing in a running application calls the cache yet: the reader is wired into the confirm path in gac-s10b1c2 and the refresh button is drawn by gac-s10b2b, so there is no live use, no real GitHub read, and nothing is `live-verified` or `production-observed`. I re-ran the story's test file on merged master: 80 passed, 0 failed. I also re-ran `tests/check-gac-s10b1a-resolve-tenant-rules.js`: 56 passed, 0 failed. Each criterion below is shortened to what it asserts; the full wording is in the story. The test numbers (U for cache unit, I for route, R for review-added, N for non-functional) are those printed by the test file.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: a read under 5 minutes old is reused by the same person; the adapter is not called for the file. Evidence: tests U1, U2, U7b in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: past 5 minutes the adapter is called again. Evidence: tests U3 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: an unreadable result is never cached; the next resolve calls the adapter again. Evidence: tests U4 (four classes), U5, U5b in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a malformed result is cached and served within 5 minutes without a new fetch. Evidence: tests U6, U7 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: ten concurrent cold resolutions read the file once. Evidence: tests U8, R8 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: two tenants, and names that would concatenate alike, have separate entries and keys. Evidence: tests U9, U10, U11, R4, R5 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a person whose token cannot read gets unreadable with class repository-not-visible, fetch-failed or timeout, and no text, note or settings, even with a warm cache. Evidence: tests U12 (three rows), U12b, U15, I27, I28, I29, R1, R2, R3 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: a reachability record under 60 seconds old means no root listing. Evidence: tests U16 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: a person who passed the check receives the note and settings. Evidence: tests U17 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: a valid refresh re-reads at once and replaces the entry. Evidence: tests I1, I2 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC11 | ✅ | Criterion: a refresh inside 30 seconds reads nothing and redirects to refresh=too-soon. Evidence: tests I3, I4, I4b in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC12 | ✅ | Criterion: a failed refresh leaves the cached entry served unchanged. Evidence: tests I5, U5b in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC13 | ✅ | Criterion: a refresh with no valid CSRF token is rejected and nothing is read. Evidence: tests I6, I7, I8, I15 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC14 | ✅ | Criterion: a product id that is not a UUID answers 404, no query, nothing read. Evidence: tests I9 to I13b, R9 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC15 | ✅ | Criterion: a viewer is refused as gate-confirm refuses a viewer and nothing is read. Evidence: tests I14, I15, R10 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC16 | ✅ | Criterion: ten concurrent callers of a warm cache: the first (cannot read) is unreadable, the nine are not refused. Evidence: tests U18 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC17 | ✅ | Criterion: a shared read that ended unreadable is not handed to waiters; each retries once with its own token; a successful retry stores its entry. Evidence: tests U19, U20, U20b, R1 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC18 | ✅ | Criterion: an empty login lists every time and never writes or reads a record. Evidence: tests U21 (empty string, null, undefined), U24 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC19 | ✅ | Criterion: a failed refresh does not start the 30-second window. Evidence: tests I16 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC20 | ✅ | Criterion: another tenant's product answers 404 after exactly one tenant-scoped query and nothing is read. Evidence: tests I17, R11 in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |
| AC21 | ✅ | Criterion: each refresh outcome is a 303 to the stated refresh= address (ok, too-soon, failed with a class, no-repository). Evidence: tests I18 to I26, I25, I25b in `tests/check-gac-s10b1b-rule-cache.js` pass on merged master (80 passed, 0 failed). Run against doubles, the in-memory fake database and a local fake server; no real GitHub read. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

One file outside the contract: `tests/check-gac-s10b1a-resolve-tenant-rules.js` gained four lines that reset the cache for tests that resolve twice for one key (the cache is process wide). No assertion was changed. It was accepted under the owner's standing instruction for small mechanical additions and is recorded in decisions.md (2026-12-19). Otherwise the merge touched the new cache module, the tenant rules resolver, the gates route handler, the route registration in `server.js`, the implementation plan, the implementation review record and the story's test.

## Process Deviations

The independent review (a separate AI agent, not independent of the model) passed with findings: no code defect, three MEDIUM and several LOW test gaps, found by 127 single-line mutations of which about 85 were caught. Twelve tests were added afterwards (R1 to R12) and closed the gaps. One survivor remains: the entry re-check at the start of a waiter's retry, a redundant guard. Full suite in a disposable clone: 948 files, 1 failed: check-pcr-s1-test-runner, a known timing flake that passes alone.

## Test Plan Coverage

80 assertions pass on merged master. All 21 acceptance criteria have at least one named test; the boundaries at exactly 5 minutes, 60 seconds and 30 seconds are untested because the story does not say which side they fall on.

## NFR Status

Performance: a cached read with a valid reachability record adds under 50 milliseconds, shown by N1 (median of 21 runs, in process, on a test machine); it is a wall-clock assertion and could flake on a loaded runner, and it says nothing about a real GitHub round trip. Security: tenant isolation including key collisions (U9, U10, R4, R5, N2), CSRF guarded refresh (I6 to I8, I15), no token in any key, value or log line (N3). Accessibility and audit: not applicable here (no screen; recording is gac-s10b2a).

## Follow-ups

- Nothing calls the cache from a running application yet. The refusal on the confirm path is gac-s10b1c1, the production wiring is gac-s10b1c2, and the refresh button and notices are gac-s10b2b, so the behaviour for a real organisation is unconfirmed.
- No real GitHub read or real root listing has happened; the real reader and listing have only run against a local fake server.
- The cache is per process. Behaviour with several server machines (up to 5 minutes of different versions, a refresh reaching one machine) is untested on a real two-machine deployment, as the story says; it belongs in the verification script.
- On a public repository the per-person reachability check means publicly readable, which the file already is; accepted and recorded in decisions.md.
- The refresh windows map is never pruned; it is bounded by the number of products.
- The exact 5 minute, 60 second and 30 second boundaries are untested by design.

## Metrics

Metric 2 (the diagram matches what actually runs), Metric 5 (tenants use the configurability) and the Tier 3 metric (no edit takes effect below a platform floor): the cache and the refresh route now exist and are tested, but nothing live calls them, so none of these metrics has moved.
