# AC Verification Script: List recorded check results by feature, with the rule file labels for older rows

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s20-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds one page, Recorded check results, at `/gates/results`. It lists the organisation's recorded rule check results by feature, newest first, and for each row says which rule file was in force: an organisation rule file (with its hash), no rule file, no connected repository, an unreadable or malformed file, no product at all, or, for rows recorded before rule files existed, the words `recorded before rule files existed`. It is read only, shows only the signed-in person's own organisation, and shows 25 features or 50 rows a page.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks on page text, queries and wiring run with `node tests/check-gac-s20-results-list.js`. Do not run `npm test` in a worktree (it runs git commands). It prints one line per check starting PASS or FAIL and a total.
3. The layout checks run in a browser with Playwright, `npx playwright test tests/e2e/gac-s20-results-list.spec.js`. They are not part of `npm test`. They had never run when this plan was written, so scenarios 8 and 9 are the first time they are seen.
4. Scenarios 10 to 12 need the staging site or a local server with a real PostgreSQL database and a signed-in person. Scenario 11 needs a database with a few thousand rows.
5. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the commands and read the lines named in each scenario.

**Reset between scenarios:** nothing to reset for scenarios 1 to 9. For scenarios 10 to 12 use a throwaway organisation; the results table is append-only, so rows you create stay.

---

## Scenarios

### Scenario 1: The list of features, newest first, with a link for each (AC1, AC2)

1. Run `node tests/check-gac-s20-results-list.js`.
2. Read the lines for T1 to T4.
3. Expected: PASS for each. T1 shows each feature once with its count and latest time, most recent first, equal times by name. T3 and T4 show the sentence `No check results have been recorded yet.` for an organisation with no rows and no query at all for a session with no organisation.

### Scenario 2: One feature's rows, and a feature with none (AC3, AC4)

1. Read the lines for T5 to T7.
2. Expected: PASS. Rows are newest first with time, stage, story, check, result, mode, person and rule file label; the page for a feature the organisation does not have, and for one only another organisation has, is the same page, `No check results have been recorded for this feature.`.

### Scenario 3: Older rows and rows with no product (AC5, AC6)

1. Read the lines for T8 and T9.
2. Expected: PASS. A row with no rule file columns reads `recorded before rule files existed` (never `none`) and still shows its time. A row recorded with no product reads `No product linked: the platform's own values applied.` and sits under its feature.

### Scenario 4: Every other label (AC7)

1. Read the lines for T10 to T12.
2. Expected: PASS. The full hash for an organisation file; one fixed sentence each for no file, no repository, unreadable, malformed and test mode; `Rule file state not recognised.` for anything else, with the stored text not shown.

### Scenario 5: One organisation never sees another's rows (AC8)

1. Read the lines for T13 to T15.
2. Expected: PASS. Two organisations with a feature of the same name each see only their own rows; a `tenantId` in the address changes nothing; a row from the store belonging to another organisation is dropped.

### Scenario 6: Paging (AC9, AC9b, AC10)

1. Read the lines for T16 to T21.
2. Expected: PASS. 25 features or 50 rows a page, `Next` and `Previous` only when they lead somewhere, `Showing 26 to 50`, the database asked for one more row than the page to know whether a next page exists, a bad `page` shows page 1, a page past the end says `There are no results on this page.`, and no row is repeated or skipped across pages even when rows share a time.

### Scenario 7: Read only, failures, escaping (AC11 to AC17)

1. Read the lines for T22 to T36 and H1 to H4, N1 to N3.
2. Expected: PASS. The statements are one SELECT each with the organisation as the first condition and bound values; nothing but SELECT is issued; the real server redirects a signed-out person and serves a signed-in one; an unwired or failing store gives a `role="alert"` sentence with no error text; markup in any value is escaped; a repeated, empty or over-long `feature` gives `Not found` before any query; the dates and counts from the real driver's shapes are shown correctly; the fake test database pages correctly.

### Scenario 8: Layout at four widths (AC18, AC19)

1. Run the Playwright spec and read tests E1 and E2.
2. Expected: at 1024 pixels a header row and one table row per result with aligned cells; at 768, 767 and 320 each result is stacked, each value has its label before it and the header row is hidden.

### Scenario 9: No sideways scrolling or overflow (AC20, AC21)

1. Read tests E3 and E4 (a 60 character feature name and a 64 character hash are in the fixture).
2. Expected: pass at all four widths. At 320 pixels the document is asserted for the page's own container only; that scope is an owner decision.

### Scenario 10: Manual layout cross check (AC18 to AC21; supplements, never replaces, E1 to E4)

1. Open `/gates/results` on staging, signed in, first at a desktop width, then in a phone sized window (about 400 pixels wide) and a window of exactly 768 pixels.
2. Expected: a table at desktop width; stacked results with labels at 768 and below; no sideways scrolling; the hash wraps. Record what you see. This is also the owner's structural review of the markup against the 768 pixel rule of `DESIGN.md`.

### Scenario 11: The query uses the existing index (AC11b)

1. On a real PostgreSQL database that holds the table `gate_check_results` with a few thousand rows across several organisations (staging, or a local copy), run `EXPLAIN` on the two statements of the story (with an organisation id, a feature name, 51 and 50 as the bound values) and, if the planner prefers a table scan for a small table, again after `SET enable_seqscan = off`.
2. Expected: the row statement shows an index scan on `gate_check_results_tenant_feature` ordered without a separate sort of all rows; the feature statement reads only that organisation's slice of the same index. Paste the two plans into the pull request. If no real database is available, write "not run" there; do not claim it.

### Scenario 12: A big organisation stays quick (NFR performance)

1. With the database of scenario 11 (5000 rows for one organisation), open `/gates/results`, the first feature, and page 2 of a feature.
2. Expected: each page renders in under 1 second; the page never lists more than 25 features or 50 rows.

---

## Result

| Scenario | Result (pass / fail / not run) | Notes |
|----------|-------------------------------|-------|
| 1 to 9 | | |
| 10 | | |
| 11 | | |
| 12 | | |
