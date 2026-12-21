# Definition of Done: List recorded check results by feature at /gates/results (gac-s20)

**PR:** https://github.com/heymishy/skills-repo/pull/1226 | **Merged:** 2026-12-21T22:32:16Z (merge commit 166fd9374)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s20-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s20-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

A read-only page `GET /gates/results` lists the organisation's recorded check results by feature (25 a page), and `?feature=<name>` lists one feature's rows (50 a page), each with its rule file label. The tenant comes only from the session. Deviations: two planned staging database checks were NOT run (the query-plan check, AC11b, and the 5000-row timing), the owner's manual 768 pixel review was not done, seven tests were added after the plan (R1 to R7) plus one browser assertion, and one existing-function weakness was accepted as out of scope.

---

## AC Coverage

Layers: AC1 to AC17 are asserted by the plain Node file `tests/check-gac-s20-results-list.js` (50 assertions: 43 as built plus R1 to R7 from the independent review). AC18 to AC21 are asserted by the browser spec `tests/e2e/gac-s20-results-list.spec.js` (5 cases, E1 to E5, counted separately). AC (Acceptance Criterion) identifiers follow the story file; test identifiers follow the test plan.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the feature list shows each feature once with its count and latest time, most recent first, ties by name, each name linking to the encoded feature address. Passes (T1, T2). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: no recorded result, and a session with no organisation, give 200 with the fixed sentence, no table, and no query without an organisation. Passes (T3, T4). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: a feature's rows newest first with the eight columns, `No story` when none, and a link back. Passes (T5, T6). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: an unknown feature and another organisation's feature give the same 200 page text, never echoing the name. Passes (T7, byte for byte). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a row with both rule file columns null reads `recorded before rule files existed`, not `none`. Passes (T8). | `integration-real-code` | Reconciled on 2026-12-22: the code and test T8 show the recorded time on such a row, as the story says (the Recorded cell is drawn for every row). The sentence in the pull request description that no time is shown was wrong: it mixed this list up with the owner's 2026-12-21 decision about the line on the gates view of gac-s10c4a (AC8), which is a different screen. No code change is needed |
| AC6 | ✅ | Criterion: a `no-product` row reads `No product linked: the platform's own values applied.` and appears under its feature. Passes (T9). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: the labels for `file` (with the full hash), the five other states and an unrecognised value (stored value never shown) are exact. Passes (T10 to T12; R1 added for a state named like an inherited property, per the review). | `integration-real-code` | R1 added after review |
| AC8 | ✅ | Criterion: two organisations with the same feature name each see only their own rows and counts, a `tenantId`, `tenant` or `tenant_id` parameter changes nothing, and a foreign row from the store is dropped. Passes (T13 to T15). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: 25 features a page, `Next` and `Previous` rules, `Showing 26 to 50`, 26 rows asked for with offset 25, no count. Passes (T16, T17). | `integration-real-code` | Review tests added after the plan cover an exactly full last page (a `Next` link with nothing after it), the fake database's offset and a non-numeric count (review L1; which of R1 to R7 is which is not itemised here) |
| AC9b | ✅ | Criterion: an invalid `page` shows page 1; a page past the last shows 200 with `There are no results on this page.` and a link to page 1. Passes (T18, T19). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: 50 rows a page, links keep the feature, 51 rows asked for with offset 50, no row twice or skipped on equal times. Passes (T20, T21). | `integration-real-code` | None |
| AC11 | ✅ | Criterion: each read issues one `SELECT` with named columns, `tenant_id = $1` first, the stated ordering, bound `LIMIT` and `OFFSET`, tenant from the call argument. Passes on a recording pool (T22 to T24). | `integration-real-code` | None |
| AC11b | ⚠️ | Criterion: on real PostgreSQL holding a few thousand rows, `EXPLAIN` of each statement uses `gate_check_results_tenant_feature` and no sequential scan. NOT RUN: it needs the staging database (verification script scenario 11). The story itself says this is a manual step and not claimed by the unit tests. | `manual` | NOT RUN. Owner decision 8 at definition of ready: run on staging when the pull request is ready, or say "not run". It was not run. Whoever has the staging database must run it, and include one case-mixed example (see Scope Deviations item 5) |
| AC12 | ✅ | Criterion: only `SELECT` statements are issued; the route is registered for `GET` only behind `authGuard`; a signed-out request is redirected. Passes (T25, T26, T29). | `integration-real-code` | None |
| AC13 | ✅ | Criterion: an unwired or throwing store gives 200 with a `role="alert"` sentence, no error text, statement or table name, and a log line without row data. Passes (T27, T28; a review test pins the failure log line). | `integration-real-code` | Review test added after the plan for the log line (L1) |
| AC14 | ✅ | Criterion: every stored value is escaped plain text, the feature link is percent-encoded then escaped. Passes (T30). | `integration-real-code` | None |
| AC15 | ✅ | Criterion: a repeated, empty or over 200 character `feature` gives a plain 404 `Not found` before any query. Passes (T31). | `integration-real-code` | None |
| AC16 | ✅ | Criterion: the gates view has a `Recorded check results` link; the results page has the heading, breadcrumb, back link and the Gates sidebar mark. Passes (T32, T33; a review test added for the second breadcrumb). | `integration-real-code` | Added assertion for the second breadcrumb after review |
| AC17 | ✅ | Criterion: a `Date` value and a text count (the real driver's shape) show as ISO 8601 text and a number; an invalid date shows `Time not recorded`. Passes (T34, T35; a non-numeric count added after review). | `integration-real-code` | Non-numeric count assertion added after review |
| AC18 | ✅ | Criterion: at 1024 pixels each result is one table row under a header row, cell tops within 2 pixels. Passes (E1, with one assertion added by the reviewer that in-cell labels are at most 2 pixels wide above 768). Layout criterion classified at definition of ready as an automated visual test. | `e2e-browser` | The spec ran on Windows before the pull request; two layout faults were found and fixed by its first runs. No separate Linux run is recorded |
| AC19 | ✅ | Criterion: at 768, 767 and 320 pixels each result is stacked with labels first and the header row hidden. Passes (E2). | `e2e-browser` | As AC18 |
| AC20 | ✅ | Criterion: no sideways scroll at 1024, 768 and 767 with a long name and a 64 character hash; at 320 the container only (owner accepted on 2026-12-19). Passes (E3). | `e2e-browser` | As AC18 |
| AC21 | ✅ | Criterion: no block level element in the container overflows at 320, 767, 768 and 1024. Passes (E4; E5 is listed in the plan as a fifth browser test). | `e2e-browser` | As AC18 |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Seven tests and one assertion added after the plan:** R1 to R7 in the Node file (43 became 50) and one assertion in browser case E1.
2. **No migration:** both indexes the page needs already existed.
3. **Capability matrix:** one entry in `tests/e2e/capability-matrix.json` (listed once, lane extended), and two answers placed before the older by-feature branch in `src/web-ui/adapters/fake-test-db.js`, both named in the contract.
4. **Accepted out of scope (review L2):** dropping the tenant filter inside the existing `readResults` survives this story's tests and `check-gac-s4-web-check-results`. The function is untouched and not called by this page, and the store's `select` binds the tenant in SQL. Recorded for a later hardening story.
5. **Ordering difference (review L3, accepted):** the fake database orders by JavaScript string comparison while PostgreSQL uses the database collation, so ties by `feature_slug` or `check_id` could appear in a different order on a real database when names differ only in case or punctuation. Ordering by time is exact. This cannot be settled without staging.

## Test Plan Coverage

**Tests from plan implemented:** 48 planned (36 unit T1 to T36, 5 browser E1 to E5, 4 hygiene H1 to H4, 3 non-functional N1 to N3). Built: 43 Node assertions as built plus 7 added (50), and 5 browser cases; the exact one-to-one mapping of the hygiene and non-functional checks to the 43 is not established here.
**Tests passing:** 50 / 50 in the Node file (about 1.6 s alone), 5 / 5 in the browser spec, 76 / 76 in the store test.

**Red-first:** before any source edit the Node file ran 1 passed, 42 failed.
**Independent review:** PASS WITH FINDINGS, no high or medium finding. L1 fixed (R1 to R7), L2 accepted (out of scope), L3 accepted (collation), L4 fixed (one browser assertion).
**Mutations:** 81 tried, all killed except two equivalent mutants and the one accepted out-of-scope survivor (L2).
**Linux check (WSL, node 20, branch merged with master):** gac-s20 50, store test 76, gates view 50, gates states 37, capability matrix 8, check list 56, gate list OK.
**Design tokens check:** passes on `gates-results.js` and `routes/gates.js`.
**Full suite in a disposable clone (with gac-s19 merged in):** 964 files, 6 failed, all load-related timing tests, none from this story.
**PR checks (`gh pr checks 1226`):** all ten passed: Core browser tests, Cross-tenant isolation spec, Fake database differential, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A and Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**NOT RUN (need staging database access, the owner or the orchestrator):**
- The query plan on real PostgreSQL (AC11b, verification scenario 11).
- The 5000-row render time on the staging database, budget under 1 second (verification scenario 12).
- The owner's manual 768 pixel structural review (verification scenario 10).
- A Linux run of the browser spec is not recorded separately from the pull request checks.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Tenant isolation | ✅ | T13 to T15 and T7: tenant from the session only, foreign rows dropped, identical 200 page for unknown and foreign feature. |
| Read only, no write | ✅ | T25, T26, T29. |
| Index use and no sequential scan | ⚠️ | NOT RUN (AC11b). Reasoning only: the row query is equal on the first two index columns; the feature query grows with the organisation's row count, a limit the story states. |
| Performance, 5000 rows under 1 second | ⚠️ | NOT RUN on staging (scenario 12). |
| Design tokens only | ✅ | Design token check passes. |

## Metric Signals

No metric signal is recorded for this story: it is a read-only page and no measured value was moved or read. The Tier 3 exposure measure (no organisation's rows appear for another) is held at zero in test by T13 to T15; no production signal exists.

## Follow-ups

- Run AC11b and the 5000-row timing on staging; include a case-mixed example for ordering.
- A later hardening story for the tenant filter inside `readResults` (review L2).
