**Superseded 2026-12-18 by gac-s10b2a and gac-s10b2b (split after review run 3; owner-approved).**

## Story: Record which rule file was in force with each check result, and show the four read states on the gates view

**Story ID:** gac-s10b2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see on the gates view which state my organisation's rule file is in, and find on every recorded check result which file and settings were in force**,
So that **an outage, a missing file and a malformed file are never confused with each other, and the audit trail never says "no rules" for an outage**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It ties each recorded result to the exact file hash, the state of the read and the settings read, and it tells a person on the view what state their file is in and what to do.

## Architecture Constraints

- ADR-013 (architecture decision record 13): interpretation stays in gac-s10a; this story records and displays what gac-s10b1 resolved.
- **Recording.** The results table `gate_check_results` (gac-s4, append-only) gets four nullable columns through `migrateGateCheckResultsSchema` in `src/web-ui/modules/gate-check-results.js`, run after the `CREATE TABLE` (so a fresh database works) with `ADD COLUMN IF NOT EXISTS`: `product_id` (the journey's product, null when none), `rule_file_hash` (the gac-s10a hash, or `none`), `rule_file_state` (`file`, `no-file`, `no-repository` or `not-read-test-mode`) and `applied_settings` (JSON text: the effective settings, the rejections, the not recognised list, the schema version, the notice kinds including `floors-unreadable` and `modes-unreadable` from gac-s10a, and `appliedToVerdict`). `appliedToVerdict` is `false` until gac-s10c1 uses the settings in the validators and sets it `true`, so a row never claims settings were applied that the validators did not use. `none` is recorded only for a confirmed absence (`no-file`, `no-repository`) and for `not-read-test-mode`; it never stands for an outage. Touchpoints in `gate-check-results.js`: `COLUMNS`, `buildRows`, `pgStore.insert` and `select`, `runAndRecord` (which receives the resolved rules from gac-s10b1), and the in-memory fake database `src/web-ui/adapters/fake-test-db.js`, which must understand the four columns. A new store method `latestRuleFileHash(tenantId, productId)` returns the `rule_file_hash` and `created` time of the product's most recent row, scoped to the tenant (`gate_check_results` has no product column today and `select` takes only `(tenantId, featureSlug)`; `product_id` is added here for this reason, for gac-s10c4).
- **Refused is not "Not recorded".** When gac-s10b1 refuses (unreadable or malformed) nothing is recorded, because the refusal comes before `runAndRecord`. The existing gac-s4 "Not recorded" notice means something else: the read was fine, the checks ran, and saving the results failed. The two messages never appear together and use different words.
- **`not-read-test-mode`** is recorded only when the fake database is wired in test mode with no reader (`runAndRecord` otherwise returns `ran: false` in test mode with no store).
- **The gates view** (from gac-s2 and gac-s3) shows one product at a time, chosen by a `product` query parameter that must be a product of the signed-in person's own tenant (otherwise 404), defaulting to the tenant's first product by name that has a connected repository, with a selector for the others. It shows the state notices below, the refresh button and the old-row label. The notice wording is fixed here so tests do not invent it:
  - `no-repository`: "No repository is connected to this product, so the platform's own values apply." with a link to the existing product repository connection page.
  - `no-file`: "No rule file was found in a repository that could be read, so the platform's own values apply."
  - `unreadable`: "The rule file could not be read with your sign-in (reason: <class text>). Your repository may be empty or not visible to you; a colleague with access may see a different result. Moving on from a stage is refused for this product until it can be read." Never "platform defaults apply".
  - `malformed`: "The rule file at governance/tenant-rules.json is malformed (<reason>). Moving on from a stage is refused for this product until it is fixed. Fix the file, then press refresh; another server can take up to 5 minutes to see the fix."
  - Refresh outcomes: "Refreshed less than 30 seconds ago." and "Could not refresh (<class>); the earlier copy is still in use."
- The settings themselves, side by side, are gac-s10c4. This story renders only the state notice, the refresh control, the product selector and the old-row label.
- Design system: follows `DESIGN.md` including its 768px rule, set with `hasDesignSystemTrack: true`, server rendered through `renderShellWithNav`. Every acceptance criterion below is asserted on rendered text or markup (a `role="alert"` block, a button element), not on CSS layout, so none is classified under the layout rule.
- MC-SEC-01 (mandatory security constraint on unsanitised text): everything file-derived or error-derived is escaped; the token never appears in a page.
- **Touchpoints named.** `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if any cited line of `gate-check-results.js` or a view file moves, and the web notes in the check list that describe results.

## Dependencies

- **Upstream:** gac-s10b1 (and so gac-s10a); gac-s4 (done)
- **Downstream:** gac-s10c1 (sets `appliedToVerdict` true), gac-s10c4 (reads `latestRuleFileHash`), gac-s18, gac-s19

## Acceptance Criteria

**AC1:** Given the migration function, When it runs twice on an existing database, Then there is no error and each of the four columns exists once.

**AC2:** Given a fresh database, When the migration runs, Then the table is created before the columns are added and all four columns exist.

**AC3:** Given rows written before the migration, When the migration has run, Then the rows are unchanged and hold null in the four columns.

**AC4:** Given a stage confirmed for a product with a readable valid file, When its rows are saved, Then each row carries `product_id`, `rule_file_state` `file` and `rule_file_hash` equal to the gac-s10a hash of the file.

**AC5:** Given state `no-file`, When rows are saved, Then `rule_file_state` is `no-file` and `rule_file_hash` is `none`.

**AC6:** Given a journey with no product, When rows are saved, Then `product_id` is null, `rule_file_state` is `no-repository` and `rule_file_hash` is `none`.

**AC7:** Given a file with a rejected setting and an unknown key, When rows are saved, Then `applied_settings` holds the effective settings, the rejection (setting, value given, floor) and the not recognised key.

**AC8:** Given the loader returned a `floors-unreadable` notice, When rows are saved, Then `applied_settings` records that notice kind.

**AC9:** Given rows saved before gac-s10c1 uses the settings in the validators, When they are read, Then `appliedToVerdict` is `false`.

**AC10:** Given a stage refused as unreadable, When the refusal happens, Then no row is saved.

**AC11:** Given a stage refused as malformed, When the refusal happens, Then no row is saved.

**AC12:** Given a valid read and a save that fails, When the person is told, Then the existing "Not recorded" notice is shown and the refusal wording is not.

**AC13:** Given `NODE_ENV=test`, the fake database wired and no reader, When rows are saved, Then `rule_file_state` is `not-read-test-mode` and `rule_file_hash` is `none`.

**AC14:** Given rows for two products and two tenants, When `latestRuleFileHash(tenantId, productId)` is called, Then it returns the most recent hash and time for that tenant's product only, and returns nothing for a product with no rows.

**AC15:** Given a row with null rule file columns, When the view shows it, Then it is labelled "recorded before rule files existed", not `none`.

**AC16:** Given state `no-repository`, When the gates view is opened, Then it shows the `no-repository` notice with a link to the product repository connection page.

**AC17:** Given state `no-file`, When the view is opened, Then it shows the `no-file` notice.

**AC18:** Given state `unreadable`, When the view is opened, Then it shows the `unreadable` notice with the class text, and the page does not contain "platform defaults apply" or "platform's own values apply".

**AC19:** Given state `malformed`, When the view is opened, Then it shows the `malformed` notice with the reason and the instruction to fix the file and press refresh.

**AC20:** Given the view, When it is rendered, Then a refresh control is a button element reachable by keyboard that posts with the CSRF token.

**AC21:** Given a refresh inside the 30-second limit, When the page returns, Then it shows "Refreshed less than 30 seconds ago." and a failed refresh shows the "Could not refresh" text naming the class.

**AC22:** Given each notice, When the page is rendered, Then it is a `role="alert"` block whose words name its state, so no state relies on colour.

**AC23:** Given file-derived or error-derived text containing markup, When the page is rendered, Then it appears escaped and the page contains no token.

**AC24:** Given a `product` parameter that is not one of the person's tenant's products, When the view is opened, Then the answer is 404; and Given no parameter, Then the first product by name that has a connected repository is shown with a selector for the others.

**AC25:** Given the edits to `gate-check-results.js` and the view, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass with `governance/check-list.json` updated.

## Out of Scope

- Reading, caching, refreshing and refusing (gac-s10b1).
- Showing the settings side by side and the last recorded hash (gac-s10c4).
- Applying settings to verdicts and modes (gac-s10c1, gac-s10c2, gac-s10c3).
- The file's own text in the view (gac-s19).

## NFRs

- **Performance:** The view adds one cached read and one indexed query for the hash; a cached read adds under 50 milliseconds.
- **Security:** Escaped output; tenant-scoped queries; no token in a page.
- **Accessibility:** Notices are `role="alert"` blocks with their words; the refresh control is a keyboard reachable button.
- **Audit:** Each result is stored with the hash, the state, the product and the settings read.

## Complexity Rating

**Rating:** 2
**Reason:** A migration of an append-only table, a store method and a set of fixed notices, all on understood ground.
**Scope stability:** Stable

## Review findings answered

Run 1 (`review/gac-s10b-review-1.md`): 1-H2 (recorded status for unreadable): the recording bullet and AC4 to AC11 (`none` only for absence). 1-M4 (audit window and mapping): `appliedToVerdict`, recorded rejections and notice kinds (AC7 to AC9). 1-M5 (migration touchpoints, old rows): AC1 to AC3, AC15. 1-M7 (design track): the flag, AC20 to AC23. 1-L6 (which screen): the gates view, AC16 to AC19.
Run 2 (`review/gac-s10b-review-2.md`): 2-M6 (compound ACs): split to 25. 2-M8 (check-list touchpoint): AC25. 2-L3 (viewer token wording): the `unreadable` notice text and AC18. 2-L4 (test-mode state reachable only with the fake database): the `not-read-test-mode` bullet and AC13. Run 2 gac-s10a 2-L5 (floors and modes notices recorded): AC8. Run 2 gac-s10c 2-M3 (no product column or query for the hash): the new column and `latestRuleFileHash`, AC14.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
