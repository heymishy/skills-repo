# Implementation review: gac-s10b1b (cache the organisation's rule file per organisation and repository, and let a person refresh it)

**Reviewer:** an independent review agent (separate from the builder), 2026-12-19
**Verdict:** PASS WITH FINDINGS (no code defect; three MEDIUM and several LOW test gaps, closed after the review by twelve added tests)

## Scope checked

All 21 acceptance criteria and every architecture constraint in the story were checked against `src/web-ui/modules/tenant-rules-cache.js`, `src/web-ui/modules/tenant-rules.js`, `src/web-ui/routes/gates.js` and `src/web-ui/server.js`: the key formats, the 5 minute entry life, the 60 second reachability record, the 30 second refresh window, single flight that shares only the file read, waiters that never inherit reachability or failure, an unreadable result never cached and never replacing an entry, the empty login, the failed refresh that does not start the window, the 303 redirects and the 404 rules, the CSRF guard first after the session check, the role gate before the handler, and no token in any key, value or log line. No deviation was found. There is no open redirect or header injection: the product id is a whole UUID before it reaches the Location header and the class is validated against the nine fixed names.

## Mutation checks

127 single-line breakages of the new code were each run against the story test file; about 85 were killed. The survivors were the real test gaps below plus equivalent or harmless changes.

## Findings and what was done

- MEDIUM-1: nothing tested that a reachability record is never written on a failure path (failed shared read, failed retry, failed refresh, throwing listing). Fixed: tests R1, R2, R3.
- MEDIUM-2: the UUID gate was under-tested (a missing start anchor, a longer last group, wildcard middle groups, optional dashes). Fixed: R9 (nine hostile ids and an upper case UUID).
- MEDIUM-3: removing the early return after the role gate refused survived, because the source scan only checked order. Fixed: R10 scans for the return as well. A driven test through `server.js` is not possible because it cannot be required twice in one process.
- LOW: dropped key fields (tenant, repository, product) survived, fixed by R4 and R5; the 1500 millisecond budgets were unpinned, fixed by R6; the stale-read guard (a slow earlier read overwriting a refresh) was untested, fixed by R7; a late caller served from a waiter's stored entry, R8; tenant and token taken from the form, R11; nosniff header, R12.
- Re-run of the mutations after the fixes: the record-on-failure writes, the stale-read guard, the record and entry key fields, the UUID start anchor, the removed early return and the listing budget are now all killed. One survivor remains: the entry re-check at the start of a waiter's retry (a redundant guard, since the waiter's read would simply read again). Boundaries at exactly 5 minutes, 60 seconds and 30 seconds are untested by design (the story does not say which side they fall on).
- LOW, accepted: on a public repository the root listing succeeds for any signed-in token, so "reachable" there means publicly readable, which the file already is; the refresh windows map is never pruned (bounded by the number of products).

## Suites

The story test file 80 passed, 0 failed (68 delivered at review, 12 added after). The existing suites that read what changed passed unmodified apart from the three one-line resets in the gac-s10b1a test file: gac-s10b1a 56, gac-s2 50, gac-s3 36, gac-s4 76, gac-s10a1 159, gac-s10a2 96; `scripts/check-gate-list.js` and `scripts/check-pipeline-state-integrity.js` pass.

## Files touched against the contract

All contract files were touched as listed. One file outside the contract: `tests/check-gac-s10b1a-resolve-tenant-rules.js` has three one-line cache resets (the cache is process wide, so two tests that resolve twice for one key now need a reset). `governance/check-list.json` is unaffected.
