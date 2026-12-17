# Review Report: Read an organisation's rule file through the product repository connection, cache it, and refuse the move on when it cannot be read or is malformed — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — applies (the story edits `src/web-ui/routes/journey.js`; no test file exists yet, so `node scripts/check-journey-fixture-usage.js` runs at /test-plan) / G — N/A / H — N/A
**Outcome:** FAIL (two HIGH)

## Review diff against runs 1 and 2 (gac-s10b-review-1 and gac-s10b-review-2)

| Earlier finding | Status in run 3 (checked against the real code) |
|---|---|
| 1-H1 whose token reads | Resolved as a decision (option 2). Residual: the shared cache weakens "the signed-in person's own token" (3-M4). |
| 1-H2 no state for unreadable | Resolved (classes, AC7 to AC12, AC25). |
| 2-H1 read sits in a block production skips | Resolved on placement. Verified: `skills.js` sets `_stageDone` at line 6054 and the read now sits outside `if (!session._stageDone)` (`journey.js` line 2680), before `runAndRecord` (2788). The next stage session is only created in this handler (lines 3087 to 3196), so refusing here does stop the move on through this route. Other routes: see 3-M2. |
| 2-M1 resolver not tenant scoped | NOT resolved as written: the quoted SQL uses a column that does not exist (3-M1), and the board relay gives the resolver no pool (3-H1). |
| 2-M4 budget | Resolved in design (remaining budget passed to the second request). Verified: `realFetchRepoPath(owner, repo, path, token, timeoutMs)` takes a fifth argument and an abort is `ArtefactFetchError` with `cause === 'timeout'`. The "stated tolerance" in AC10 is not stated (3-L2). |
| 2-M5 two adapters, test-mode order | Resolved (one adapter, two steps, ordering constraint). Verified: `GITHUB_API_BASE` is read at module load and `server.js` wires `setFetchRepoPath` at line 286 only outside test mode. |
| 2-M6 compound ACs | Partly resolved: 33 ACs now, but AC13, AC25, AC26, AC27, AC29 still bundle several assertions (3-M6). |
| 2-M7 CSRF and cross-tenant refresh | Resolved (AC23, AC24). |
| 2-M8 check-list touchpoint | Resolved. Verified: 14 entries of `check-list.json` cite `journey.js`. |
| Root listing precondition (task item 4) | Feasible. `realFetchRepoPath` with an empty path builds `.../repos/o/r/contents/`, a directory answer is mapped to an array, a 404 throws `ArtefactNotFoundError`; the real GitHub answer for a trailing-slash root listing is not exercised anywhere in the repo (3-L3). |

## HIGH findings — must resolve before /test-plan

- **[3-H1]** E — The board Advance relay gives the new resolver no database pool. AC2 and "Isolation" call `getProductRepoForTenant(pool, tenantId, productId)` "with the values the handler already holds". `handlePostGateConfirm(req, res, pool)` receives `pool` only from `server.js` line 4174; the board relay in `src/web-ui/routes/products.js` line 3936 calls `handlePostGateConfirm(req, mockRes)` with no pool (the story itself says "the board relay passes none"). Scenario: a person presses Advance on the board for a product with a connected repository; the new fail-closed code calls `pool.query` on `undefined`, throws, and the relay answers 500, or (if caught as `product-not-found`) the board refuses every advance for every product. AC30 only tests that the board shows a refusal message, never that a valid advance still works through the relay.
  Fix: name where the pool comes from (for example `getDbPool()` of `export-data-source.js`, already wired at startup, or pass the pool in the relay and name `products.js` as a touchpoint), and add an AC: the board Advance for a readable product with a valid file succeeds, and one with no pool wired in local mode behaves as `no-repository`, never as an exception.
- **[3-H2]** Sizing — 33 acceptance criteria in one story is not buildable or reviewable in one pass by one builder with TDD and one reviewer. It holds five separate deliverables (tenant-scoped resolver and states; a two-step reader adapter with classification and a time budget; a cache with single flight; a refresh route with rate limit and CSRF; the confirm-path refusal with its message and the wiring) and edits `journey.js`, a new adapter, two new modules, `server.js`, `products.js` (3-H1) and `governance/check-list.json`. The split increased the count (run 2 reviewed the same content as 14 to 15 ACs). Required: split as proposed in the summary of this run (`gac-s10b1a` reader and resolver, AC1 to AC11 and AC32, 12 ACs; `gac-s10b1b` cache and refresh, AC14 to AC24, 11; `gac-s10b1c` confirm-path refusal and the two-tenant wiring test, AC12, AC13, AC25 to AC31 and AC33, 10). Several ACs state one outcome several ways and can be merged first: AC14 and AC15 (one expiry rule), AC10 and AC11 (one timeout class), AC25 and AC26 with AC29 (one refusal contract with two reasons), AC27 and AC28 (one message contract).

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C / E — The resolver's SQL is wrong for the real schema. "`SELECT repo_provider, repo_owner, repo_name FROM products WHERE id = $1 AND tenant_id = $2`". The `products` table's key is `product_id` (`server.js` line 1130; every other query in `routes/products.js` and `export-data-source.js` uses `WHERE product_id = $1`). A test written from the story against the in-memory `fake-test-db.js` would pass or fail depending on what that fake accepts, and production would answer "no such column". Fix the column, and name `fake-test-db.js` as a touchpoint (it must understand this query, as `gac-s10b2` already says for the new columns). Also say what a `repo_provider` of null with owner and name present means (rows created before `repo_provider` was populated): AC5 as written refuses it as `provider-unsupported`.
- **[3-M2]** E — Fail-open paths remain where a stage passes under platform values with no read. (a) `handlePostJourney` (`journey.js` line 516) never sets `productId`, so a journey started from the plain `/journey` route has no product and is state `no-repository` forever: an organisation member can avoid the organisation's file by starting the work outside a product. (b) `handlePostStories` (line 3402) and the "more stories" branches start the next stage without passing through gate confirm. Neither is mentioned. State which routes are covered, make product-less journeys an explicit decision (accepted gap with a decisions.md entry, or refused when the tenant has any product with a rule file), and list the uncovered routes in Out of Scope.
- **[3-M3]** B / E — Every confirm is refused, including stages the file cannot affect. The read sits before `runAndRecord`, which handles only five stages (`STAGE_GATES`: discovery, benefit-metric, definition, test-plan, definition-of-ready); stages such as review, estimate and trace never use a rule. AC25 and AC26 say "When a stage is confirmed". An unreadable or malformed file would therefore stop every stage including ones with no organisation setting, a wider blast radius than gac-s10c1 allows for the command line ("the other five never read it and are never refused because of it"). Say that the read and the refusal apply to the five checked stages only, or justify all stages in decisions.md.
- **[3-M4]** E — The shared cache weakens the owner's option 2. The key has no person in it (`[tenantId, productId, owner, repo, path]`). A colleague with repository access warms the cache; for the next 5 minutes a person whose own token cannot read the repository is not refused (and is told nothing); the reverse also holds: an `unreadable` result is never cached, so the same person is refused every time the cache is cold. The same cached file text feeds the gates view for anyone in the tenant (the note is shown to people who may not have repository access). The lag paragraph covers file versions across machines, not this per-person effect. Add it to the stated lag and to decisions.md, or add the reader's login to the key.
- **[3-M5]** C — The refusal message instructs a button that does not exist until a later story, and the recovery is wrong for most classes. AC27 requires "fix the file and press refresh on the gates view for the product with a link to it". The refresh button, the `product` query parameter of the view and the notices are drawn by gac-s10b2 (an ACs-depend-on-later-story defect), and the release-order bullet lets this story ship with gac-s10c1 while gac-s10b2 is not listed. Also, for `provider-unsupported`, `product-not-found`, `reader-not-wired`, `fetch-failed` (a 401 or 403) and `repository-not-visible` (a token that lacks access) "fix the file" is not the recovery. Fix: give each class its recovery sentence in the story (so the test plan asserts text, not invents it), and either move the refresh button into this story or make gac-s10b2 a stated precondition of release.
- **[3-M6]** C — Compound and under-specified ACs. AC13 holds two scenarios; AC25 and AC26 each assert a status, an error body, no recorded results and a log event; AC27 asserts five message contents; AC29 holds two scenarios ("`_stageDone` already true" and "not set"); AC20 asserts a re-read and a replaced entry. Each is separate observable behaviour. Also the object that the handler passes on after a successful read (the "resolved rules") has no name or shape; gac-s10b2 says `runAndRecord` "receives the resolved rules from gac-s10b1" and gac-s10c1 says "the same resolved settings object", so three stories depend on an interface this story never defines. Name it (for example `resolveTenantRules(...)` returns `{ state, class, reason, hash, schemaVersion, settings, rejections, notRecognised, notices }`) and add an AC that the handler resolves once per confirmation.
- **[3-M7]** E — Classification claims that depend on unverified GitHub behaviour. A file over 1 MB comes back as empty text, which gac-s10a turns into the reason "the file is empty", so the person is told to fix an empty file that is in fact too large. Organisation approval restrictions on the OAuth app answer 403 (class `fetch-failed`), also with the "fix the file" recovery. State the reason for the large file (a size reason from the reader) and the recovery for 403.

## LOW findings — note for retrospective

- **[3-L1]** C — A cached `malformed` result is served for 5 minutes to everyone in the tenant; the recovery instruction says "another server can take up to 5 minutes" but a person on the same server also waits until they press refresh. Fine, but say so.
- **[3-L2]** C — AC10 says "a stated tolerance" and none is stated; give a number.
- **[3-L3]** D — No AC or smoke step exercises the real GitHub root listing (`.../contents/` with a trailing slash). The two-step reader depends on it; add a manual smoke step in the verification script.
- **[3-L4]** D — The refresh route's product identifier is not validated as a product id before the query; add "an id that is not a UUID answers 404".
- **[3-L5]** D — The ADR-012 reference says "vendor-specific access behind an adapter" but the story hard-fails any non-GitHub provider; consistent with the adapter calling only GitHub, but state it as a known limitation rather than a decision.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 3 | PASS at the threshold (3-M2, 3-M3 undeclared gaps) |
| AC quality | 2 | FAIL (3-H1 no pool on a named path; 3-H2 and 3-M6 size and compound ACs; 3-M1 wrong column) |
| Completeness | 3 | PASS at the threshold (3-M5, 3-M6) |

Category E: ADR-012 and ADR-013 referenced and respected; ADR-025 (tenant scoping at the application layer) respected in design but the quoted query breaks (3-M1). D37 injectable adapter rule: all four parts present (stub throws, explicit wiring AC, wiring as a separate task, behavioural wiring test). Category F: applies at /test-plan.

## Readiness for /test-plan

Not ready. After the split and the edits for 3-H1, 3-M1, 3-M5 and 3-M6 each of the three sub-stories can be ready.

## Summary

2 HIGH, 7 MEDIUM, 5 LOW.
**Outcome:** FAIL — AC quality scores 2 (the relay path has no pool; 33 ACs cannot be built and reviewed in one pass).
