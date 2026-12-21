## Test Plan: List recorded check results by feature, with the rule file labels for older rows

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s20-review-2.md`; 0 HIGH, 0 MEDIUM). Run 1 (`review/gac-s20-review-1.md`) findings 1-M1 to 1-M3 are applied in the story.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), HTML (hypertext markup language), SQL (structured query language), ISO (International Organization for Standardization date format), B2 (the CLAUDE.md rule that layout-dependent criteria are classified at definition of ready).

**Proposed test files (two) and one matrix edit:**
1. `tests/check-gac-s20-results-list.js` (plain Node, built-in `assert`, `process.env.NODE_ENV = 'test'`, a local `test(name, fn)` collector, same shape as `tests/check-gac-s10c4b-gates-states.js`). Unit tests T1 to T30, hygiene H1 to H4, NFR tests N1 to N3. Runs in well under 30 seconds alone; the one test that starts the real server in a child process (T29) follows `tests/check-gac-s2-gates-view.js`. It never requires `server.js` in its own process (a child process only).
2. `tests/e2e/gac-s20-results-list.spec.js` (Playwright, same shape as `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`: the page body is rendered with `renderShell` and the module's own render function, served through `page.route('**/gates-results-fixture', ...)`, web font requests aborted, no server and no config change). Tests E1 to E5.
3. `tests/e2e/capability-matrix.json`: one entry for the new spec (capability `diagrams`, lane `extended`, as for the gac-s10c4b entry). Checked by H4.

**Proposed fixtures:** none committed. Rows are built in the test (a helper `row(overrides)` with the fifteen columns, and generators for 60 features and 120 rows); the page is read through `handleGetGates`' sibling handler `handleGetGateResults` with a fake `req`/`res` and a store double set with `setStore`. The store double records every call. A second set of tests uses the real `pgStore` over a recording pool double that returns `recorded_at` as a `Date` and `COUNT(*)` as a text number (the real driver's shapes), and a third uses `createFakeTestDb()` from `src/web-ui/adapters/fake-test-db.js` through `wireGateCheckResults`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Feature list: each feature once, count, latest time, newest first, name tie-break, encoded link | 2 (T1, T2) | - | - | - | - | green |
| AC2 | No rows at all, and a session with no organisation: 200, sentence, no table; no query without an organisation | 2 (T3, T4) | - | - | - | - | green |
| AC3 | A feature's rows newest first with the eight columns and `No story`, back link | 2 (T5, T6) | - | - | - | - | green |
| AC4 | Unknown feature and another organisation's feature: same 200 page text | 1 (T7) | - | - | - | - | green |
| AC5 | Older row label `recorded before rule files existed`, not `none`, with its time | 1 (T8) | - | - | - | - | green |
| AC6 | `no-product` label, row under its feature | 1 (T9) | - | - | - | - | green |
| AC7 | Labels for `file` (full hash, and damaged), the five other states, an unrecognised value | 3 (T10, T11, T12) | - | - | - | - | green |
| AC8 | Two organisations, same feature name, foreign parameters ignored, foreign row dropped | 3 (T13, T14, T15) | - | - | - | - | green |
| AC9 | 25 features a page, links, `Showing 26 to 50`, 26 rows offset 25, no count | 2 (T16, T17) | - | - | - | - | green |
| AC9b | Invalid `page` is page 1; past the last page gives the line and link, 200 | 2 (T18, T19) | - | - | - | - | green |
| AC10 | 50 rows a page, links keep the feature, 51 rows offset 50, no row twice or skipped on equal times | 2 (T20, T21) | - | - | - | - | green |
| AC11 | Statement shape on a recording pool | 3 (T22, T23, T24) | - | - | - | - | green |
| AC11b | Plan on real PostgreSQL uses `gate_check_results_tenant_feature` | - | - | - | 1 (scenario 11 of the verification script) | Needs a real database; cannot be proved by a unit test | amber |
| AC12 | Only SELECT issued; GET only behind `authGuard`; signed-out redirected | 3 (T25, T26, T29) | - | - | - | - | green |
| AC13 | Store unwired or throwing: 200, `role="alert"` sentence, no leak, log has no row data | 2 (T27, T28) | - | - | - | - | green |
| AC14 | Escaping of every stored value and the encoded link | 1 (T30) | - | - | - | - | green |
| AC15 | Repeated, empty or over 200 character `feature`: 404 plain text, no query | 1 (T31) | - | - | - | - | green |
| AC16 | Link on the gates view; heading, breadcrumb, back link, sidebar mark on the page | 2 (T32, T33) | - | - | - | One assertion each (review 1-L1) | green |
| AC17 | `Date` and text count from the real driver shape; invalid date fallback | 2 (T34, T35) | - | - | - | - | green |
| AC18 | 1024 px: table rows, header, aligned cell tops | - | - | 1 (E1) | - | CSS-layout-dependent; automated visual spec (B2) | amber |
| AC19 | 768, 767, 320 px: stacked, labels shown, header hidden | - | - | 1 (E2) | - | CSS-layout-dependent | amber |
| AC20 | No sideways scroll (document at 1024, 768, 767; container at 320) with long slug and hash | - | - | 1 (E3) | - | CSS-layout-dependent; 320 scope owner item | amber |
| AC21 | No block level element overflowing at the four widths | - | - | 1 (E4) | - | CSS-layout-dependent | amber |
| Wiring (CLAUDE.md D37 rules 2 and 4) | The real `pgStore` and the real server answer `/gates/results` from stored rows | 2 (T29, T36) | - | E5 (page in a browser from the fixture) | - | - | green |
| Rules outside the ACs | Design tokens, source has no write statement, `fake-test-db` honours order, limit and offset, matrix entry present | 4 (H1 to H4) | - | - | - | - | green |
| NFR | Performance (one statement a request; 51 rows at most; 5000 row budget manual), security (token never in page, no statement text), accessibility (table headers, `nav` name, `role="alert"`) | 3 (N1 to N3) | - | - | 1 (scenario 12) | - | green |

Test counts: 36 unit tests (T1 to T36), 5 end-to-end (E1 to E5), 4 hygiene (H1 to H4), 3 NFR (N1 to N3), 48 in all, plus two manual scenarios (11 and 12) in the verification script.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | A feature appears once per run, or the order is by name | T1 asserts one entry per feature, order by latest time, and the name tie-break with two features sharing a time |
| AC1 | The link is not encoded (a name with `&` or a space) | T2 |
| AC2 | The page shows an empty table or throws without an organisation | T3, T4 (the store double counts calls: zero) |
| AC3 | Oldest first, or a missing column, or `null` printed for a missing story | T5, T6 |
| AC4 | The other organisation's feature gives a different page, or 403 | T7 compares the two page texts byte for byte |
| AC5 | The label for both null columns is `none` | T8 asserts the label and asserts the page does not contain `>none<` for that row |
| AC6 | A `no-product` row is hidden because it has no product, or labelled as an older row | T9 |
| AC7 | A new state falls through to the older row label; the unknown stored text is echoed | T10 to T12 (T12 puts a decoy string as the state and asserts it is absent) |
| AC8 | The tenant comes from the query string; the module trusts the store | T13 (parameters), T14 (two organisations), T15 (store double returns a foreign row) |
| AC9 | Page size 26, or a `COUNT` over the table, or Previous shown on page 1 | T16, T17 |
| AC9b | `page=0` or `page=abc` gives an error; a page past the last throws | T18, T19 |
| AC10 | Offset arithmetic off by one repeats a row; order not stable on equal times | T20, T21 (rows with equal times; union of pages equals the whole list, no repeats) |
| AC11 | `SELECT *`, tenant not first, no LIMIT, tenant interpolated into the text | T22 to T24 |
| AC12 | An insert is attempted on view; POST registered | T25, T26, T29 |
| AC13 | The error message or statement is printed in the page | T27, T28 |
| AC14 | A slug with `<script>` is printed raw | T30 |
| AC15 | A repeated `feature` is joined and queried | T31 (zero store calls) |
| AC17 | `recorded_at` printed as a long date string; count printed as `"3"` object | T34, T35 |
| AC18 to AC21 | Table does not stack at 768; a 64 character hash widens the page | E1 to E4 |
| Fake database | The fake returns every row unpaged for the new query | T36 (through `createFakeTestDb`: 120 rows, page 2 has 50 and the right ones) and H3 |

---

## Unit tests (tests/check-gac-s20-results-list.js)

Each test sets `process.env.NODE_ENV = 'test'`, calls the handler `handleGetGateResults(req, res, pool)` of `src/web-ui/routes/gates.js` with a fake request (`session: { tenantId, login }`, `url`, `query`) and a fake response that records status, headers and body, and a store double set through `setStore` (restored after each test). The page text is read from the response body.

- **T1 (AC1)** Rows for 3 features with different latest times: each feature once, the count and the latest time shown, most recent first. A fourth feature shares a latest time with one: name ascending.
- **T2 (AC1)** A feature named `a b&c` links to `/gates/results?feature=a%20b%26c` (percent-encoded, then escaped in the attribute).
- **T3 (AC2)** No rows: status 200, `No check results have been recorded yet.`, no `<table`.
- **T4 (AC2)** `session.tenantId` missing: the same page and the store double was called zero times.
- **T5 (AC3)** A feature with 4 rows of different times: order newest first; two rows with the same time are ordered by check name ascending then id.
- **T6 (AC3)** Each row shows time, stage, story, check, result, mode, the actor, the label; a null story shows `No story`; the page has a link back to the list.
- **T7 (AC4)** An unknown feature and a feature held only by another organisation give status 200 and byte-identical bodies containing `No check results have been recorded for this feature.`.
- **T8 (AC5)** A row with null `rule_file_hash`, `rule_file_state`, `product_id` shows `recorded before rule files existed` and its ISO time; the row text does not contain `none`.
- **T9 (AC6)** A row with state `no-product` and null product shows exactly `No product linked: the platform's own values applied.` and appears under its feature.
- **T10 (AC7)** A `file` row shows `Organisation rule file` and the full 64 character hash in `<code>`.
- **T11 (AC7)** One row each for `no-file`, `no-repository`, `unreadable`, `malformed`, `not-read-test-mode`: each shows its exact sentence of the story.
- **T12 (AC7)** A `file` row with a null hash shows `hash not recorded`; a row whose state is a decoy string such as `<b>zzdecoy</b>` shows `Rule file state not recognised.` and the decoy is absent from the page.
- **T13 (AC8)** A request carrying `?tenantId=other&tenant=other&tenant_id=other`: the store double is asked with the session's tenant only.
- **T14 (AC8)** Two organisations with rows for the same feature name: each sees its own counts and rows on the list and on the feature page; neither page contains the other's actor or check ids. (This repeats the isolation test of `tests/check-gac-s4-web-check-results.js` for the new reads.)
- **T15 (AC8)** A store double that returns a row with another organisation's `tenant_id`: the row is not shown and is not counted.
- **T16 (AC9)** 60 features: page 1 shows 25, `Next` to `?page=2`, no `Previous`; page 2 shows features 26 to 50, `Showing 26 to 50`, both links; the last page shows no `Next`.
- **T17 (AC9)** The store double records `{ limit: 26, offset: 25 }` for page 2, and no call with a count.
- **T18 (AC9b)** `page` of `abc`, `0`, `-1`, `1000000`, a repeated `page` and an array shows page 1.
- **T19 (AC9b)** Page 9 of a 60 feature list: status 200, `There are no results on this page.` and a link to page 1.
- **T20 (AC10)** 120 rows for one feature: 50 on page 1, 50 on page 2, 20 on page 3; the links keep `feature=<name>`; the store double records limit 51 and offset 50 on page 2.
- **T21 (AC10)** Rows with 5 identical times: reading page by page and joining gives the whole list in a fixed order with no row twice (a store double that sorts as the SQL does, with the id as the last key).
- **T22 (AC11)** With the real `pgStore` over a recording pool: the feature query is exactly one statement beginning `SELECT`, with `WHERE tenant_id = $1`, `GROUP BY`, the order and `LIMIT $2 OFFSET $3`, and the parameters `[tenant, 26, 25]`.
- **T23 (AC11)** The row query: `WHERE tenant_id = $1 AND feature_slug = $2`, `ORDER BY recorded_at DESC, check_id, id`, `LIMIT $3 OFFSET $4`, parameters `[tenant, feature, 51, 50]`; the statement text contains the fifteen column names and no `*`.
- **T24 (AC11)** The tenant and the feature are never in the statement text (a tenant value holding quote characters appears only in the parameters).
- **T25 (AC12)** Opening and paging the list and a feature: every statement the recording pool saw begins `SELECT`.
- **T26 (AC12)** `server.js` (source read live, CRLF tolerant, comments stripped) has exactly one registration of `/gates/results`, its method is `GET`, and it calls `authGuard`.
- **T27 (AC13)** The store is unwired (`setStore` not called, fresh module): status 200, a `role="alert"` block with `Recorded results could not be read. Try again in a moment.`.
- **T28 (AC13)** The store throws `new Error('relation gate_check_results SECRET')`: the page contains neither `SECRET` nor `relation` nor `SELECT`; the console error line contains no row data (console captured).
- **T29 (AC12, wiring)** A child process starts the real server in test mode (as `check-gac-s2-gates-view.js`): signed out, `/gates/results` redirects to `/`; with the test session cookie it answers 200 with the heading `Recorded check results`; a POST to the path is not answered as the page. The child is killed in `finally`.
- **T30 (AC14)** Feature, story, check, actor and a label each holding a tag with an attribute, `"` and `&`: all escaped; the session token string does not appear anywhere.
- **T31 (AC15)** `feature` repeated, empty and 201 characters: status 404, `Not found`, content type plain text, store double called zero times.
- **T32 (AC16)** The gates view page (`handleGetGates`) contains a link `Recorded check results` to `/gates/results`.
- **T33 (AC16)** The results page has the heading, the crumb `Gates`, the link `Back to the gates view`, and the sidebar entry for gates marked current.
- **T34 (AC17)** The recording pool returns `recorded_at` as a `Date` and `result_count` as `'7'`: the page shows the ISO text and `7`.
- **T35 (AC17)** An invalid date value shows `Time not recorded`.
- **T36 (wiring and the fake database)** Through `wireGateCheckResults(createFakeTestDb())` and `saveResults` of 120 rows over 3 features: the list counts are right, page 2 of one feature has 50 rows and the newest-first order holds. This fails if the fake's old by-feature branch answers the new query.

## Hygiene tests

- **H1** `node scripts/check-design-tokens.js <file> --base origin/master` exits 0 for `src/web-ui/modules/gates-results.js` and `src/web-ui/routes/gates.js` (run as a child process; skipped with a printed reason when the script or the base ref is missing).
- **H2** The source of the two new store methods and the two new module functions (read live, CRLF tolerant) holds no `INSERT`, `UPDATE` or `DELETE`.
- **H3** `fake-test-db.js` source holds a branch for the new row query placed before the older by-feature prefix (index positions compared).
- **H4** `tests/e2e/capability-matrix.json` lists `tests/e2e/gac-s20-results-list.spec.js` exactly once with a lane.

## End-to-end tests (tests/e2e/gac-s20-results-list.spec.js)

Pages are built with the module's render function from a fixture of 3 features and 6 rows, including one row with a 64 character hash and one feature name of 60 unbroken characters. B2 classification: AC18 to AC21 are verified by this automated visual spec, with a 2 pixel tolerance and block level scope; RISK-ACCEPT is not chosen.

- **E1 (AC18)** At 1024: a header row is visible; for each result the tops of its cells differ by at most 2 px.
- **E2 (AC19)** At 768, 767 and 320: the header row is not visible; each value is preceded by its label; the second value's top is at least the first value's bottom and left edges differ by at most 2 px.
- **E3 (AC20)** At 1024, 768, 767: `documentElement.scrollWidth` and `body.scrollWidth` are not greater than `clientWidth`; at 320 the same for the page's own container only (commented).
- **E4 (AC21)** At the four widths no `p`, `li`, `td`, `th`, `div`, `h1` or `h2` inside the container has `scrollWidth` greater than `clientWidth`.
- **E5 (wiring in a browser)** The fixture page at 1024 shows the three feature names as links and the older-row label text.

## NFR tests

- **N1** A page request issues exactly one statement; the row query never asks for more than 51 rows.
- **N2** No page contains the token string, a statement or a table name.
- **N3** The page has `<th scope="col">` headers, a `nav` with `aria-label`, and the unreadable block carries `role="alert"` and words.

## Coverage gaps

- AC11b needs a real PostgreSQL database; it is verification script scenario 11 and is not claimed by any unit test (the fake database and the differential test of `tests/differential/` do not cover these statements; out of scope).
- Playwright could not be run at planning time: E1 to E5 are specifications that have never run against a built page; the first run may need the spec adjusted for real rendering within its stated scope.
- The 320 pixel document scope (AC20) is an owner item.

## Criteria that need a story edit

None.
