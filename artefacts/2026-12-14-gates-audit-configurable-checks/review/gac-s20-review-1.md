# Review Report: gac-s20 (list recorded check results by feature, with the rule file labels) - Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md`
**Date:** 2026-12-21
**Categories run:** A (Traceability), B (Scope), C (AC quality), D (Completeness), E (Architecture compliance); F, G and H are not applicable (no journey, skill or journeys route test file is in scope). Review never asks questions, so every category ran on the whole story.
**Numbering:** run 1 of the story as first written on 2026-12-21 (21 criteria, AC1 to AC21). The placeholder it replaced was never reviewed. Checked against merged code: `src/web-ui/modules/gate-check-results.js`, `src/web-ui/routes/gates.js`, `src/web-ui/modules/gates-settings.js`, `src/web-ui/adapters/fake-test-db.js`, `src/web-ui/server.js` (route table around line 3590), `tests/check-gac-s2-gates-view.js` (spawned test server precedent), `tests/e2e/capability-matrix.json`, `src/web-ui/modules/credits.js` (paging precedent).
**Outcome:** PASS (0 HIGH, 3 MEDIUM, 4 LOW)

## Verified claims (read against merged code and siblings)

- Nothing in `src/web-ui/` calls `readResults` (searched `src/` for the name: only the module itself and its tests). `readResults` needs a feature slug and has no paging, so a list by feature needs new reads: the story adds them.
- The four nullable columns and both indexes exist as the story says (`migrateGateCheckResultsSchema`). `ruleColumns` writes `none` as the hash for every state but `file`, and null for all three rule columns only when no rules object is given, so a row with both null is an older row or one recorded without rules; gac-s21 (merged) makes the second impossible for a checked stage.
- The existing by-feature branch of `fake-test-db.js` matches by `indexOf(...) === 0` on a prefix that the story's new row query would also match, so without a new branch placed first the fake database would return every row unsorted and unpaged. The story names this (the mock-shape bullet).
- The real driver returns `recorded_at` as a date value and `COUNT(*)` as text; the fake returns text. The story names this (AC17).
- `renderShellWithNav` is the route wrapper the gates view uses (`sendPage`); the new handler lives in `routes/gates.js` beside it, so it can reuse `sendPage` and `shellOptions` without exporting them.
- The 768 pixel rule and the stacked label pattern exist (`gates-settings.js`, `max-width:768px`); `DESIGN.md` names 768px as the single breakpoint.
- `tests/e2e/capability-matrix.json` must list every browser spec (the gac-s10c4b miss, `decisions.md` 2026-12-21); the story names the entry.
- The wording `recorded before rule files existed` and `No product linked: the platform's own values applied.` are exactly as the owner gave them (`reference/gac-s10-group2-owner-confirmations.md`, item B1) and as `gac-s10c4a` AC8.

## HIGH findings - must resolve before /test-plan

None.

## MEDIUM findings - resolve or acknowledge in /decisions

- **[1-M1]** C - AC9 holds three separate behaviours (the first page and its links, the `page` value rule, a page past the last) and is too long to give one test a clear reason to fail. Fix: split into AC9 (25 a page, links, the line, the 26 rows and offset) and AC9b (an invalid `page` shows page 1; a page past the last shows the line and a link, status 200).
- **[1-M2]** C - AC11 mixes a unit assertion (the statement text) with a manual real database check; a reader cannot tell which is claimed by tests. Fix: AC11 is the recorded statement shape; AC11b is the manual plan check on real PostgreSQL, stated as evidence and not as a unit test.
- **[1-M3]** C - AC7 does not say what a `file` row shows when its hash is null or empty (a damaged row). Fix: `Organisation rule file` followed by `hash not recorded`.

## LOW findings - note for retrospective

- **[1-L1]** C - AC16 joins four small facts (link on the gates view, heading, breadcrumb, back link and sidebar mark); acceptable because each is one assertion, but the test plan should give each its own assertion.
- **[1-L2]** D - The sizing is 23 criteria after the fixes, which is high for rating 2. It is one page and one module; most criteria are one assertion. Recorded as an owner question with the option to split the four layout criteria and the capability matrix into a second story.
- **[1-L3]** C - The within-run order (checks reversed because they are stored a millisecond apart) is a visible oddity; it is stated as a known limit in the story. Accept.
- **[1-L4]** E - The feature query's cost grows with the organisation's own row count (it reads the organisation's slice of the index); stated as a limit with a budget in the NFRs and a manual check. Accept.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS (both carried-over criteria kept verbatim as AC5 and AC6; owner decisions of 2026-12-19 and 2026-12-21 cited) |
| Scope integrity | 4 | PASS (out of scope names product, settings text, filters, export, run grouping, impersonation, parked outsider access) |
| AC quality | 3 | PASS (1-M1, 1-M2, 1-M3) |
| Completeness | 4 | PASS (tenant isolation, older rows, paging, sorting, a feature with no rows, read only, design system, 768 rule and the index are each a criterion or a named constraint) |
| Architecture compliance | 4 | PASS (ADR-013 respected: no rule is interpreted; MC-SEC-01 escaping; design tokens; no migration; the route is registered in `server.js` and wired behaviourally, see the test plan) |

B2 check: AC18 to AC21 are the layout-dependent criteria and are classified now with a named Playwright spec; AC1 to AC17 assert text, markup and statements.

## Sizing

Right for one page and one module once 1-M1 to 1-M3 are applied; large by count (see 1-L2).
