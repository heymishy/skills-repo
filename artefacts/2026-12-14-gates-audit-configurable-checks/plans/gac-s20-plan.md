# Implementation plan: gac-s20 (recorded check results listed by feature)

**Story:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md`. **Test plan:** `test-plans/gac-s20-test-plan.md`. **Contract:** `dor/gac-s20-dor-contract.md` (binding). Branch `feature/gac-s20`, worktree `.worktrees/gac-s20`.

## Names chosen (the test plan leaves them open)

- Module `src/web-ui/modules/gate-check-results.js` gains two exported reads: `listFeatureSummaries(tenantId, { limit, offset })` and `readResultsPage(tenantId, featureSlug, { limit, offset })`, and two store methods on `pgStore`: `featureSummaries(tenantId, limit, offset)` and `selectPage(tenantId, featureSlug, limit, offset)`. Both reads throw `Adapter not wired` when the store lacks the method. `readResults` is untouched.
- New module `src/web-ui/modules/gates-results.js`: `ruleFileLabel`, `parsePage`, `renderFeatureList`, `renderFeatureRows`, `renderEmpty`, `renderUnreadable`, `RESULTS_CSS`.
- Handler `handleGetGateResults(req, res, pool)` in `src/web-ui/routes/gates.js` plus the link `Recorded check results` on the gates view.

## Tasks

1. Red first: write `tests/check-gac-s20-results-list.js` (T1 to T36, H1 to H4, N1 to N3) and `tests/e2e/gac-s20-results-list.spec.js` (E1 to E5); add the matrix entry; commit them failing and record the red counts below.
2. Store reads: two functions and two `pgStore` methods in `gate-check-results.js` (SELECT only, tenant first, bound `LIMIT` and `OFFSET`, the module drops a row whose tenant differs).
3. Fake test database: two answers in `fake-test-db.js`, placed before the existing by-feature prefix, honouring order, limit and offset.
4. Render module `gates-results.js` (labels, table, pager, CSS with tokens only, stacked at 768 and below).
5. Handler and link in `routes/gates.js` (one statement per request, `limit + 1` paging, 404 for a bad `feature`, alert block on a failed read), shell wrapped through the existing `sendPage` (which calls `renderShellWithNav`).
6. Wiring (its own task, CLAUDE.md D37): the one `GET /gates/results` registration in `server.js` behind `authGuard`. The wiring tests assert behaviour: T29 starts the real server in a child process and reads a 200 page for a signed-in session and a redirect when signed out; T36 saves 120 rows through the real `pgStore` over the fake database and reads page 2 of a feature back in newest first order.
7. Verify: the new files, the Playwright spec if it can run from the worktree, the neighbour tests, `scripts/check-design-tokens.js`.

## Red counts (recorded before any source change)

- `node tests/check-gac-s20-results-list.js`: 43 tests (T1 to T36, H1 to H4, N1 to N3), 1 passed, 42 failed (3.7 seconds). The one pass is H4 (the matrix entry and the spec file exist; a guard that is true as soon as this commit exists).
- `tests/e2e/gac-s20-results-list.spec.js` (E1 to E5, run in Playwright 1.59.1 from this worktree with the main checkout's node_modules): the file cannot load (`Cannot find module '../../src/web-ui/modules/gates-results'`), so 0 of 5 pass.
- The plan counts the 5 browser tests in its 48; the plain Node file holds 43 of them (36 + 4 + 3).

## Green counts

- `tests/check-gac-s20-results-list.js`: 43 passed, 0 failed (about 1.5 seconds; 2 seconds with start-up).
- `tests/e2e/gac-s20-results-list.spec.js` in a real browser (Playwright 1.59.1, NODE_ENV=test, from this worktree with the main checkout's node_modules): 5 passed (6.4 seconds). Two layout faults found by the first runs and fixed in the CSS: the header cells kept their width at 768 and below, and kept their padding.
- Neighbours, each passing: check-gac-s2-gates-view 50, check-gac-s3-gate-panel 36, check-gac-s4-web-check-results 76, check-gac-s10b2a-rule-columns 58, check-gac-s10b2b1-gates-view-notices 51, check-gac-s10b2b2-refresh-link-and-memo 67, check-gac-s10c4a-gates-settings 53, check-gac-s10c4b-gates-states 37, check-gac-s21-run-and-record-requires-rules 49, check-lpw-s2-capability-matrix 8, check-gac-s1-check-list 56, check-gac-s10b1b-rule-cache 80, scripts/check-gate-list OK; the gac-s10c4b Playwright spec 8 of 8.
- `scripts/check-design-tokens.js --base origin/master`: PASS for gates-results.js and routes/gates.js.
- Not run: the query plan on real PostgreSQL (AC11b, scenario 11) and the 5000 row timing (scenario 12); both need staging database access.
