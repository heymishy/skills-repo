# Implementation review: gac-s20 recorded check results page (GET /gates/results), listed by feature, with rule file labels

**Branch:** feature/gac-s20 (builder commits 9b63b6718 test and e04024ad6 feat; reviewer additions in the commits after them, this record last). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings: two fixed by added tests, two accepted. The reviewer is a different agent from the builder.

## Spec and quality

- Scope matches the DoR contract. The diff touches exactly the contract's touchpoints: `src/web-ui/modules/gate-check-results.js` (two exported reads, two `pgStore` methods), the new `src/web-ui/modules/gates-results.js`, `src/web-ui/routes/gates.js` (handler plus the link and the export), `src/web-ui/server.js` (the import and one registration), `src/web-ui/adapters/fake-test-db.js` (two answers), the new test file, the new Playwright spec, one `capability-matrix.json` entry, and the builder's plan file. `readResults`, `latestRuleFileHash`, `saveResults`, `buildRows`, the insert, the migration and the table are untouched (checked in `git diff origin/master...HEAD`: only additions in `gate-check-results.js` besides the export line). No change to `playwright.config.js`, `governance/check-list.json`, `tests/differential/` or `gates-settings.js`.
- Tenant isolation (the headline risk) holds. The tenant is read only from `req.session.tenantId`; no code path reads `req.query.tenantId`, `tenant` or `tenant_id` (mutations M1 and M2 put it there and T13 failed). Both SQL texts have `tenant_id = $1` first with the tenant bound from the call argument; the module drops any returned row of another tenant. A session with no organisation makes no query. An unknown feature and another organisation's feature give byte-identical 200 pages (T7 compares `res.body` as a whole) and the feature name is never echoed (the empty page uses fixed sentences only; M17 echoing it was killed). No `COUNT` over the table: `COUNT(*)` appears only inside the grouped feature query, which is one SELECT over the organisation's own slice.
- Paging reads `size + 1` rows with `LIMIT $n OFFSET $m` bound; the extra row only sets `hasNext`. Page sizes 25 (features) and 50 (rows) are fixed in `gates-results.js`. The `page` parameter follows the credits rule (one whole number 1 to 999999, otherwise page 1, a repeated value is page 1).
- Queries match the story text exactly and use the existing index `gate_check_results_tenant_feature (tenant_id, feature_slug, recorded_at)` by their equality conditions: the row query is equal on the first two columns and ordered on the third, with `check_id, id` as tie-breaks (the planner needs an incremental sort for the tie-break columns, which is cheap on one feature's rows). The feature query reads the organisation's slice of the same index and sorts the groups; its cost grows with the organisation's row count, a limit the story states. `recorded_at` is `TIMESTAMPTZ NOT NULL`, so descending order has no NULL placement question. The real PostgreSQL plan check was not run (see below).
- Escaping: every stored value goes through `escHtml` (feature slug in heading and link text, story, stage, check, result, mode, actor, hash, time); the link is percent-encoded then escaped (the escape is a no-op on encoded text, M26 is an equivalent mutant). The label function never shows an unrecognised stored state (M30) and uses `hasOwnProperty` for the state lookup (M33 was a survivor, killed by added R1). `applied_settings`, the product id and the rule version are never shown (M56 and M57 killed).
- Labels: `recorded before rule files existed` (both columns null), `No product linked: the platform's own values applied.`, `Organisation rule file` plus the hash in `<code>` or `hash not recorded`, the five fixed sentences, and `Rule file state not recognised.` all match AC5 to AC7 word for word (read against the story).
- The link `Recorded check results` is on the gates view (T32; M34 removing it was killed). The route is registered once, `GET` only, behind `authGuard` (T26, T29; M35 and M61 killed). The breadcrumb and heading are as AC16 (M62 was a survivor, killed by added R5).
- The fake test database branches sit before the older by-feature prefix (H3 asserts the order) and honour `ORDER BY`, `LIMIT` and `OFFSET`. They return `recorded_at` as the stored text. Examined for a looser double than real SQL: the tenant filter, offset, tie-break by id and tie-break by feature name were each unchecked by the builder's tests (M54, M64 and M65 survived); added R3 and R6 close that. One difference between the double and PostgreSQL cannot be tested here: text ordering. JavaScript compares code units; PostgreSQL orders `feature_slug` and `check_id` by the database collation, so ties by name could appear in a different order on staging than in the tests when names differ in case or punctuation (finding L3).
- Design tokens: `node scripts/check-design-tokens.js <file> --base origin/master` passes for `gates-results.js` and `routes/gates.js` (0 off-palette colours). `node scripts/check-gate-list.js` passes (124 entries).
- The capability matrix entry exists once (H4, and `check-lpw-s2-capability-matrix` passes).
- Acceptance criteria: AC1 to AC17 are each asserted by at least one test in `tests/check-gac-s20-results-list.js` (T1 to T36, N1 to N3) that really checks the behaviour, shown by the mutation results below (every behaviour mutation was killed, after the five added tests). AC11b is manual (not run). AC18 to AC21 are asserted by the Playwright spec at 1024, 768, 767 and 320 pixels; the six CSS mutations were killed by it (one only after an added assertion, L4).

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Result | Wall time |
|---|---|---|
| `tests/check-gac-s20-results-list.js` | 43 of 43 as built; 50 of 50 with the additions | 1.6 (file's own timer 1.2 to 1.5) |
| `tests/e2e/gac-s20-results-list.spec.js` (Playwright, NODE_ENV=test, main node_modules CLI, worktree config) | 5 of 5 | 9.1 (Playwright's own 6.7 to 7.3) |
| `check-gac-s2-gates-view` | 50 passed | 2 |
| `check-gac-s3-gate-panel` | 36 | 1 |
| `check-gac-s4-web-check-results` | 76 | 3 |
| `check-gac-s10b2a-rule-columns` | 58 | 29 |
| `check-gac-s10b2b1-gates-view-notices` | 51 | 52 |
| `check-gac-s10b2b2-refresh-link-and-memo` | 67 | 4 |
| `check-gac-s10c4a-gates-settings` | 53 | 1 |
| `check-gac-s10c4b-gates-states` | 37 | 1 |
| `check-gac-s21-run-and-record-requires-rules` | 49 | 4 |
| `check-lpw-s2-capability-matrix` | 8 | 0 |
| `check-gac-s1-check-list` | 56 | 6 |
| `check-gac-s10b1b-rule-cache` | 80 | 1 |

All passed with 0 failures. The two slow neighbours (29 and 52 seconds, both unrelated to this story's code) are well under the 120 second kill limit.

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked empty after each; run of `tests/check-gac-s20-results-list.js`, and for CSS the Playwright spec)

81 mutations ran (75 on the Node file, 6 on the CSS). 76 were killed (7 only after added tests), 2 are equivalent mutants, 1 is accepted out of scope, and the CSS one found a test gap fixed in the spec. M37 was an invalid scratch mutation (pattern missing) and was replaced by M63.

| # | Mutation | Result | Killer |
|---|---|---|---|
| M1 | tenant of the feature list read from a query parameter | killed | T13 |
| M2 | tenant of a feature's rows read from a query parameter | killed | T13 |
| M3 | tenant condition dropped in the feature SQL | killed | T22, T36 |
| M4 | tenant condition dropped in the row SQL | killed | T23, T36 |
| M5 | module drops no other-tenant row (feature list) | killed | T15 |
| M6 | module drops no other-tenant row (rows) | killed | T15 |
| M7 | feature condition dropped in the row SQL | killed | T23, T36 |
| M8 | `limit + 1` changed to `limit` | killed | T16, T17, T20 |
| M9 | offset one too many | killed | 18 tests, first T1 |
| M10 | offset uses `page` not `page - 1` | killed | 18 tests, first T1 |
| M11 | feature SQL order ascending | killed | T22, T36 |
| M12 | feature SQL tie-break by name dropped | killed | T22, T36 |
| M13 | row SQL order ascending | killed | T23, T36 |
| M14 | row SQL tie-break by id dropped | killed | T23, T36 |
| M15 | row SQL tie-break by check name dropped | killed | T23, T36 |
| M16 | page sizes 25 and 50 swapped | killed | T16, T17, T18, T20 |
| M17 | unknown feature echoes its name | killed | T7 |
| M18 | another organisation's feature gives a different page | killed | T7 |
| M19 | escaping removed for the feature heading | killed | T30 |
| M20 | escaping removed for the slug in the list | killed | T30 |
| M21 | escaping removed for the hash | killed | T30 |
| M22 | escaping removed for the actor | killed | T30 |
| M23 | escaping removed for the check | killed | T30 |
| M24 | escaping removed for the story | killed | T30 |
| M25 | link not percent-encoded | killed | T2, T30 |
| M26 | link not escaped after percent-encoding | equivalent mutant (encoded text holds nothing to escape) | none possible |
| M27 | older row label shows `none` | killed | T8 |
| M28 | older row decided by the hash alone | killed | T12 |
| M29 | no-product label shortened | killed | T9 |
| M30 | unknown state shows the stored text | killed | T12 |
| M31 | `hash not recorded` dropped | killed | T12 |
| M32 | malformed label replaced by the unreadable one | killed | T11 |
| M33 | state lookup without `hasOwnProperty` (state `constructor` and the like) | survived the builder's tests; killed by added R1 | R1 |
| M34 | link on the gates view removed | killed | T32 |
| M35 | route registered without `authGuard` | killed | T29 |
| M36 | a count query added | killed | T22, T24 |
| M38 | `page=0` accepted | killed | T18 |
| M39 | seven digit page accepted | killed | T18 |
| M40 | repeated `page` not page 1 | killed | T18 |
| M41 | feature length limit 201 | killed | T31 |
| M42 | repeated `feature` accepted | killed | T31 |
| M43 | empty `feature` accepted | killed | T31 |
| M44 | `Next` always shown | killed | T16 |
| M45 | `Next` shown after exactly one full page (`>=` for `>`) | survived; killed by added R2 | R2 |
| M46 | `Showing` first position off by one | killed | T16, T18 |
| M47 | `Previous` shown on page 1 | killed | T16 |
| M48 | page 2 link of a feature uses `?` for `&page` | killed | T20 |
| M49 | query made for a session with no organisation | killed | T4 |
| M50 | failure page shows the error message | killed | T28 |
| M51 | invalid date shows the raw text | killed | T35 |
| M52 | `No story` label dropped | killed | T6 |
| M53 | unwired store gives an empty list silently | killed | T27, N3 |
| M54 | fake database ignores the id tie-break | survived; killed by added R3 | R3 |
| M55 | result count shown plus one | killed | T1, T14, T34, T36 |
| M56 | stored settings text shown | killed | T6 |
| M57 | product id shown | killed | T6 |
| M58 | date value not converted to ISO text | killed | T34 |
| M59 | non-numeric count shown raw | survived; killed by added R4 | R4 |
| M60 | link on the past-the-end page goes to page 2 | killed | T19 |
| M61 | route registered for any method | killed | T26, T29 |
| M62 | breadcrumb second crumb changed | survived; killed by added R5 | R5 |
| M63 | tenant filter dropped inside the existing `readResults` | survived (also survives `check-gac-s4-web-check-results`, 76 of 76); accepted, see L2 | none |
| M64 | fake database feature answer ignores the tenant | survived; killed by added R6 | R6 |
| M65 | fake database feature answer ignores the offset | survived; killed by added R6 | R6 |
| M66 | fake database row answer ignores the offset | killed | T36 |
| M67 | fake database row answer ignores the feature | killed | T36, R3 |
| M68 | fake database feature ties by name descending | killed | R3 |
| M69 | past-the-end sentence changed | killed | T19 |
| M70 | unreadable sentence changed | killed | T27 |
| M71 | `role="alert"` removed | killed | T27, T28, N3 |
| M72 | failure log line carries the error message | survived; killed by added R7 | R7 |
| M73 | parameter read without the own-property test (`!== undefined`) | equivalent mutant (the names read are `feature` and `page`, never inherited) | none possible |
| M74 | hash shown outside `<code>` | killed | T10 |
| M75 | `Showing` last position off by one | killed | T16, T18 |
| M76 | page 2 of the list links to the bare path | killed | T16 |
| C1 | stacked layout breakpoint 767 instead of 768 | killed | spec E2 |
| C2 | `overflow-wrap` removed from the container | killed | spec E3, E4 |
| C3 | header row not hidden when stacked | killed | spec E2 |
| C4 | in-cell labels not hidden above 768 pixels | survived the builder's spec; killed by an added assertion in E1 | spec E1 |
| C5 | hash text cannot break | killed | spec E3, E4 |
| C6 | cells stay table cells when stacked | killed | spec E2 |

## Findings

- L1 (fixed): the builder's tests did not cover a state named like an inherited property, an exactly full last page (a `Next` link shown with nothing after it), the fake database's tie-break, tenant filter and offset for the feature list, a non-numeric count, the second breadcrumb, or the failure log line. Added R1 to R7 to `tests/check-gac-s20-results-list.js` (43 became 50 passing). M33, M45, M54, M59, M62, M64, M65 and M72 are killed.
- L2 (accepted, out of scope): dropping the tenant filter inside the existing `readResults` survives both this story's tests and `check-gac-s4-web-check-results`. The function is untouched by this story (the contract forbids changing it) and the page does not call it; the store's `select` already binds the tenant in SQL. Noted for a later hardening story, not a defect of this change.
- L3 (accepted): the fake database orders by JavaScript string comparison while PostgreSQL uses the database collation, so ties by `feature_slug` or `check_id` (the last tie-break before id) could appear in a different order on a real database when names differ only in case or punctuation. Ordering by time is exact. This cannot be settled without staging; the manual plan check (scenario 11) should also read one case-mixed example.
- L4 (fixed): the Playwright spec did not notice in-cell labels showing next to the header row at 1024 pixels (C4). Added one assertion to E1 (the in-cell labels are at most 2 pixels wide above 768). The spec still passes 5 of 5.

## What could not be run (needs staging database access, not done by this review)

- AC11b and verification scenario 11: `EXPLAIN` of both statements on real PostgreSQL holding a few thousand rows, to confirm the use of `gate_check_results_tenant_feature` and no sequential scan.
- Scenario 12: the render time of the page for an organisation with 5000 rows on the staging database (budget under 1 second).
- The Playwright spec ran on Windows only; it is in the extended lane, not yet run on Linux or in CI.

## Controls

`tests/check-gac-s20-results-list.js` 50 of 50. The Playwright spec 5 of 5. Twelve neighbour files all pass (table above). `check-design-tokens` passes for both changed view files. `check-gate-list` passes. The working tree was clean after every mutation.
