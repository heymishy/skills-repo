## Story: List recorded check results by feature, with the rule file labels for older rows

**Story ID:** gac-s20
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

**Status: defined 2026-12-21 (review run 1 and run 2 in `review/`), test plan written, definition of ready written and NOT signed off.** Until 2026-12-21 this file was a placeholder that carried two criteria the owner moved out of gac-s10b2b on 2026-12-19 (item B1 of `reference/gac-s10-group2-owner-confirmations.md`: "recorded before rule files existed" and "No product linked: the platform's own values applied."). Both are kept here, as AC5 and AC6, with their exact wording.

## User Story

As a **sceptical lead engineer**,
I want to **see the recorded check results of my organisation listed by feature, with which rule file was in force on each row**,
So that **I can audit what was applied, including rows recorded before rule files existed and rows recorded with no product linked**.

## Benefit Linkage

**Metric moved:** Metric 3 (a person who did not build it can understand the view); Metric 5 (tenants use the configurability, because they can see what their rule file did on each recorded result)
**How:** Nothing in the web interface lists recorded check results today (nothing in `src/web-ui/` calls `readResults`). The gates view shows only the last recorded hash for one product. This story is the one place a person can read every row, newest first, and see for each row whether an organisation rule file, no rule file, or no product applied.

## Architecture Constraints

- **Read against what is built on master (2026-12-21).** The store is `src/web-ui/modules/gate-check-results.js` (gac-s4, extended by gac-s10b2a): the append-only table `gate_check_results` has fifteen columns, the last four nullable (`product_id`, `rule_file_hash`, `rule_file_state`, `applied_settings`), and the indexes `gate_check_results_tenant_feature` on `(tenant_id, feature_slug, recorded_at)` and `gate_check_results_tenant_product` on `(tenant_id, product_id, recorded_at)`. `buildRows` writes `rule_file_hash` as the resolver's hash for state `file` and the text `none` for every other state, and writes all three of `rule_file_hash`, `rule_file_state` and `applied_settings` as null only when no rules object was given (rows from before gac-s10b2a, or recorded with no rules). `readResults` needs a feature slug, has no paging, and cannot list features, so this story adds two read functions and two store methods; it does not change `readResults`, `latestRuleFileHash`, the insert, the migration or the table.
- **The screen and the route (answers the open points of the placeholder).** One new page, `GET /gates/results`, reached from a link on the gates view and from the same sidebar entry as the gates view (`active: 'gates'`). Without a parameter it lists the organisation's features; with `?feature=<slug>` it lists that feature's rows. A row with no product is grouped by its `feature_slug` like any other row, so it needs no product to appear. Any signed-in person of the organisation may open it (the same guard as the gates view, `authGuard`); it is read only.
- **Tenant isolation.** The tenant is read only from the session (`req.session.tenantId`), exactly as the gates view reads it, and is the first condition of every query. No query parameter can name a tenant. The module also drops any returned row whose `tenant_id` differs from the session's, as `readResults` does. A feature slug that exists only for another organisation gives the same answer as a slug that exists for nobody.
- **Paging (the staging admin credits page needed it for the same reason).** The feature list shows 25 features a page and one feature's rows 50 a page, chosen with `?page=N`. Each page request reads `limit + 1` rows with `LIMIT` and `OFFSET` and no `COUNT` over the table, and the extra row only says whether a next page exists. The `page` value follows the credits page rule (one integer from 1 to 999999, otherwise page 1). A page past the last shows a line and a link, not an error.
- **Sorting.** Features: most recent result first, ties by feature name ascending. Rows of a feature: newest first (`recorded_at` descending), ties by check name ascending then id, so the order is the same on every request. Known limit: the checks of one run are stored one millisecond apart, so within one run they appear in reverse of the order they ran.
- **A query that uses the existing index.** The row query is `SELECT <the fifteen column names> FROM gate_check_results WHERE tenant_id = $1 AND feature_slug = $2 ORDER BY recorded_at DESC, check_id, id LIMIT $3 OFFSET $4`, which the index `gate_check_results_tenant_feature` serves (equal on the first two columns, ordered on the third). The feature query is `SELECT tenant_id, feature_slug, COUNT(*) AS result_count, MAX(recorded_at) AS last_recorded_at FROM gate_check_results WHERE tenant_id = $1 GROUP BY tenant_id, feature_slug ORDER BY last_recorded_at DESC, feature_slug LIMIT $2 OFFSET $3`; it reads the organisation's slice of the same index only, never the whole table, and its cost grows with the organisation's own row count (a few thousand rows is acceptable; a stated limit, not a defect). No `SELECT *`, no query without the tenant condition. No migration is added: both indexes already exist.
- **The fake test database must answer the new queries correctly (mock-shape rule of CLAUDE.md).** `src/web-ui/adapters/fake-test-db.js` answers `gate_check_results` reads by statement prefix, and its existing prefix for the by-feature read would also match the new row query and return every row unsorted and unpaged. The new branches must be placed before it, must honour the order, `LIMIT` and `OFFSET`, and must return `recorded_at` as the text it stores. A test also feeds the module a pool double that returns `recorded_at` as a `Date` and `COUNT(*)` as a text number, which is what the real PostgreSQL driver returns, and asserts the page shows ISO 8601 text and a number.
- **The rule file label (exact words).** Decided by the row's two columns `rule_file_hash` and `rule_file_state`: both null gives `recorded before rule files existed` (the wording already used by the gates view; never the text `none`); state `no-product` gives `No product linked: the platform's own values applied.` (owner wording of 2026-12-19); state `file` gives `Organisation rule file` followed by the full hash in `<code>`; the other known states give one fixed sentence each, listed in AC7; any other value gives `Rule file state not recognised.` and never shows the stored text. Per the owner decision of 2026-12-21 (`decisions.md`, "Old rows without a time"), the line on the gates view stays without a time and the time is on this list: every row shows its recorded time, including older rows.
- **Design system.** `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` is the reference; `hasDesignSystemTrack` is true, so the `H-DESIGN` gate applies (`node scripts/check-design-tokens.js <file> --base origin/master` on each changed file holding CSS or markup colours). Tables: uppercase 10.5px muted header labels, row dividers `--line-2`, no vertical borders. The 768px rule (breakpoint `max-width: 768px`): above it one table row per result, at 768 and below each result is stacked with each value preceded by its label, the same pattern `src/web-ui/modules/gates-settings.js` uses. Server rendered through `renderShellWithNav`; new CSS uses the design tokens only; the code and hash text wrap rather than scroll the page.
- **The layout-dependent criteria are classified now (CLAUDE.md B2).** AC18 to AC21 can only be verified by a browser rendering CSS layout and are verified by an automated visual spec, `tests/e2e/gac-s20-results-list.spec.js` (Playwright), at widths 320, 767, 768 and 1024 pixels with a 2 pixel tolerance, following the precedent of `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`: no server change, the spec renders the page body with `renderShell` and the module's own render function and serves it through `page.route('**/gates-results-fixture', ...)`. The spec is added to `tests/e2e/capability-matrix.json` in the same change (a new browser spec missing from the matrix failed the full suite for gac-s10c4b). Structural compliance with the 768 rule is the platform owner's manual review at sign-off.
- **Read only.** The two new store methods issue `SELECT` only; the route is registered for `GET` only; nothing on the page posts. The page never reads or shows `applied_settings` (the stored settings text) or the product id.
- ADR-013 (rules are interpreted only in the shared governance package): this story interprets no rule; it shows stored columns. MC-SEC-01 (mandatory security constraint on unsanitised text): every stored value is escaped plain text; the feature slug in a link is percent-encoded then escaped; the token never appears in a page.
- **Touchpoints.** `src/web-ui/modules/gate-check-results.js` (two reads and two store methods), `src/web-ui/modules/gates-results.js` (new: labels, row and list rendering, CSS), `src/web-ui/routes/gates.js` (the handler, the link on the gates view), `src/web-ui/server.js` (one `GET` registration behind `authGuard`), `src/web-ui/adapters/fake-test-db.js` (the two new answers), `tests/check-gac-s20-results-list.js` (new, unit and wiring), `tests/e2e/gac-s20-results-list.spec.js` (new), `tests/e2e/capability-matrix.json` (one entry). `governance/check-list.json` cites no line of these files, so `node scripts/check-gate-list.js` is a definition of ready check, not a criterion.

## Dependencies

- **Upstream:** gac-s4 (the store and `readResults`, merged), gac-s10b2a (the four columns, the index and `latestRuleFileHash`, merged), gac-s10c4a (the gates view settings block and its stacked table pattern, merged), gac-s21 (a checked stage now always carries rules, merged; this is why a row with null rule file columns is only ever an older row).
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given an organisation with recorded results for several features, When a signed-in person of that organisation opens `/gates/results`, Then each feature appears once with its number of recorded results and its most recent recorded time (ISO 8601 text), the feature with the most recent result first, features with equal times ordered by name ascending, and each feature name links to `/gates/results?feature=<the name, percent-encoded>`.

**AC2:** Given an organisation with no recorded result at all (and, separately, a session with no organisation), When the page is opened, Then the status is 200, it says `No check results have been recorded yet.`, and it shows no table; for the session with no organisation no query is made.

**AC3:** Given a feature with recorded results, When `/gates/results?feature=<name>` is opened, Then the page lists that feature's rows, newest first (equal times by check name ascending, then by row id), each row showing the recorded time, stage, story (or `No story` when none), check, result, mode, the person who confirmed, and the rule file label, with a link back to the feature list.

**AC4:** Given a feature name for which the organisation has no rows (a name nobody has, and a name only another organisation has), When the page is opened, Then both give the status 200 and the same page text, `No check results have been recorded for this feature.`, and nothing shows whether another organisation has such a feature.

**AC5:** Given a row whose `rule_file_hash` and `rule_file_state` are both null (a row from before rule files existed), When the list shows it, Then its rule file label reads `recorded before rule files existed`, not `none`, and its recorded time is shown like any other row's.

**AC6:** Given a row whose `rule_file_state` is `no-product`, When the list shows it, Then its rule file label reads `No product linked: the platform's own values applied.`, and the row appears under its feature although it has no product.

**AC7:** Given rows in each of the other states, When the list shows them, Then the label is, exactly: for `file`, `Organisation rule file` followed by the row's full hash; for `no-file`, `No rule file: the platform's own values applied.`; for `no-repository`, `No repository connected: the platform's own values applied.`; for `unreadable`, `Rule file could not be read: the platform's own values applied.`; for `malformed`, `Rule file malformed: the platform's own values applied.`; for `not-read-test-mode`, `Rule files are not read in test mode.`; for any other stored value, `Rule file state not recognised.` with the stored value not shown anywhere on the page; and a `file` row whose hash is null or empty shows `Organisation rule file` followed by `hash not recorded`.

**AC8:** Given two organisations that both have rows for a feature of the same name, and a request that carries a `tenantId`, `tenant` or `tenant_id` query parameter naming the other organisation, When each organisation opens the list and the feature, Then each sees only its own rows and counts, the parameter changes nothing, and a row from the store that carries another organisation's id is not shown.

**AC9:** Given more than 25 features, When the list is opened, Then 25 are shown, a `Next` link to `?page=2` appears only when more exist, a `Previous` link appears only after page 1, the line `Showing 26 to 50` (with the real first and last positions) is shown on page 2, and the database is asked for 26 rows with offset 25 on page 2 and for no count of all rows.

**AC9b:** Given a `page` value that is not a single whole number from 1 to 999999 (text, zero, negative, repeated), When the list or a feature is opened, Then page 1 is shown; and given a page past the last, Then the status is 200 and the page shows the line `There are no results on this page.` with a link to page 1.

**AC10:** Given a feature with more than 50 rows, When its rows are opened, Then 50 are shown with the same `Next` and `Previous` rules, the links keep the feature name (`?feature=<name>&page=2`), the database is asked for 51 rows with offset 50 on page 2, and the order is unbroken across the page boundary (no row shown twice or skipped when two rows share a recorded time).

**AC11:** Given the two read functions, When they run against a recording pool, Then each issues exactly one statement per call, it begins with `SELECT`, names its columns, has `tenant_id = $1` as its first condition (and `feature_slug = $2` for the row query), orders as set out in the Sorting and Index constraints, uses `LIMIT` and `OFFSET` with bound parameters, and the tenant is bound from the call's tenant argument.

**AC11b:** Given a real PostgreSQL database holding a few thousand rows for several organisations, When the plan of each statement is shown (`EXPLAIN`), Then it uses `gate_check_results_tenant_feature` and no sequential scan of the whole table; this is a manual step of the verification script, recorded as evidence, and is not claimed by the unit tests.

**AC12:** Given the page is opened or paged, When the store is watched, Then only `SELECT` statements are issued and no insert, update or delete is attempted; `server.js` registers the path for `GET` only, behind `authGuard`, and a signed-out request is redirected as for the gates view.

**AC13:** Given the store is not wired, or a read throws, When the page is opened, Then the status is 200, a block with `role="alert"` says `Recorded results could not be read. Try again in a moment.`, no error text, statement or table name is shown, and the failure is logged without the row data.

**AC14:** Given a feature name, story, check, actor or stored label containing markup, quotes or an ampersand, When the page is shown, Then each is shown as escaped plain text, the feature link is percent-encoded then escaped, and the token never appears.

**AC15:** Given a `feature` that is repeated, empty, or longer than 200 characters, When the page is opened, Then the answer is 404 `Not found` as plain text before any query is made.

**AC16:** Given the gates view and the results page, When each is opened, Then the gates view has a link `Recorded check results` to `/gates/results`, and the results page has the heading `Recorded check results`, the breadcrumb `Gates`, a link `Back to the gates view`, and the sidebar entry for Gates marked current.

**AC17:** Given the pool returns `recorded_at` as a date value and `COUNT(*)` as text (as the real driver does), When the page is shown, Then the time is ISO 8601 text and the count a number; a value that is not a valid date shows `Time not recorded`.

**AC18:** Given the feature list and a feature's rows at 1024 pixels, When rendered, Then each result is one table row under a header row with the labels, and the top edges of the cells of one row differ by at most 2 pixels.

**AC19:** Given the same pages at 768, 767 and 320 pixels, When rendered, Then each result is stacked (the label of each value is shown before it, the header row is not shown), the second value's top is at least the first value's bottom and the left edges of the values of one result differ by at most 2 pixels.

**AC20:** Given the pages at 1024, 768 and 767 pixels, When rendered with a feature name and a hash of 64 unbroken characters, Then `documentElement.scrollWidth` and `body.scrollWidth` are not greater than `clientWidth`; and at 320 pixels the same is asserted for the page's own container, not for the whole document (the shell was never asserted at 320; the same scope as gac-s10c4b, accepted by the owner on 2026-12-19).

**AC21:** Given the pages at 320, 767, 768 and 1024 pixels, When rendered, Then no block level element (`p`, `li`, `td`, `th`, `div`, `h1`, `h2`) inside the page's container has `scrollWidth` greater than `clientWidth`.

## Out of Scope

- Showing the product (name or id), the stored settings text (`applied_settings`), or the rule version; a filter by stage, story, result, actor or date; a search box; a download or export; a chart.
- Grouping the rows of one run together (there is no run id stored); editing or deleting a row (the table is append-only); any write.
- The gates view's own hash line (gac-s10c4a); applying settings to verdicts; editing the rule file (gac-s11, gac-s12).
- Showing results to a person outside the organisation (gac-s15 and gac-s16 are parked by the owner).
- Impersonation: the page reads the session's own `tenantId` as the gates view does and adds no impersonation behaviour of its own.
- A product analytics event for opening the page.
- Adding the two new queries to the differential test of the fake test database against real PostgreSQL (`tests/differential/`); the real-database evidence for this story is the manual plan check of AC11.

## NFRs

- **Performance:** one statement per page request; at most 51 rows read; the feature query reads only the organisation's slice of one index. Budget: the page renders in under 1 second for an organisation with 5000 rows on the staging database (a manual check in the verification script).
- **Security:** tenant scope in every query and again in the module; escaped output; a read only route behind `authGuard`; no token, statement or stored settings text in the page; the log line carries no row data.
- **Accessibility:** a real table with column headers; the stacked layout keeps each label next to its value; the pager is a `nav` with an accessible name; the unreadable block is announced by role and words, not colour; no colour-only result.
- **Audit:** this page is the audit view of an append-only table; it adds no record of its own.

## Complexity Rating

**Rating:** 2
**Reason:** One page and one module over an existing table and index, with two new reads, a fake database branch and a visual spec at four widths. The labels, paging and tenant filter are each small; the care is in the fake database and the query shape.
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
