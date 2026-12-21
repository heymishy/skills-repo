## Definition of Ready: List recorded check results by feature, with the rule file labels for older rows

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s20-test-plan.md
**Verification script:** artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s20-verification.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s20-review-2.md (run 1 is review/gac-s20-review-1.md)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s20-dor-contract.md, reviewed against the criteria and the test plan (B1/D1, the CLAUDE.md rule that the contract must not exclude a file the test plan needs): no mismatch found. The contract has no must-not-touch file list. The files it says are not edited (`playwright.config.js`, `governance/check-list.json`, `src/web-ui/modules/gates-settings.js`, `tests/differential/`, the table and migration) have zero test assertions that need them changed; the files the tests do need (`server.js` for T26 and T29, `routes/gates.js` for T32, `fake-test-db.js` for T36 and H3, the capability matrix for H4) are listed as touchpoints.
**schemaDepends:** []
**Merge first:** nothing is unmerged upstream. gac-s4, gac-s10b2a, gac-s10c4a and gac-s21 are on master (commit 58e63290d, 2026-12-21). The builder pulls master before creating the worktree and confirms that `src/web-ui/modules/gate-check-results.js` exports `latestRuleFileHash`, that `src/web-ui/modules/gates-settings.js` exists, and that `runAndRecord` rejects a checked stage given no rules (gac-s21).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | OK | 23 acceptance criteria in Given/When/Then form (AC1 to AC8, AC9, AC9b, AC10, AC11, AC11b, AC12 to AC21); out of scope declared; benefit linkage names Metrics 3 and 5; complexity 2; scope Stable. The pipeline-state entry does not exist yet: the fields to create it are in the hand-off (`acTotal` 23) |
| H7 | No unresolved HIGH review findings | OK | Run 1: PASS, 0 HIGH, 3 MEDIUM (1-M1 AC9 split, 1-M2 AC11 split, 1-M3 damaged `file` row), all applied. Run 2: PASS, 0 HIGH, 0 MEDIUM, 3 LOW |
| H8, H8-ext | Test coverage, schema dependencies | OK | 23 of 23 criteria covered: 22 by 48 numbered tests (36 unit, 5 end-to-end, 4 hygiene, 3 non-functional) and AC11b by a manual scenario that cannot be a unit test (real PostgreSQL plan). `schemaDepends` is empty; no migration |
| H9 | Architecture constraints | OK | Populated: ADR-013 (nothing interpreted, stored columns shown), MC-SEC-01 (escaped text, no token), tenant from the session only, paging and index constraints, mock-shape rule for the fake database, design system and 768 rule; no Category E finding |
| H-E2E | Browser-dependent ACs | OK | B2 classification (CLAUDE.md B2): AC18, AC19, AC20 and AC21 are layout-dependent and are CLASSIFIED as an AUTOMATED VISUAL TEST: `tests/e2e/gac-s20-results-list.spec.js` (Playwright) at widths 320, 767, 768 and 1024 pixels, 2 pixel tolerance, block level scope, no server change; the spec is added to `tests/e2e/capability-matrix.json`. RISK-ACCEPT is not chosen. Manual scenario 10 is a cross check and the owner's structural review, never a replacement |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | OK | Confidential; profile at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md; performance, security and accessibility each have a test (N1 to N3, scenario 12); audit is stated (append-only table, no record added) |
| H-GOV | Discovery has a named approver | OK | Hamish King, Platform Owner (discovery file, approved 2026-12-16) |
| H-ADAPTER | Injectable adapter wiring (CLAUDE.md D37) | OK | No new adapter. The two new store methods extend the existing injectable store of `gate-check-results.js`; a store without them is a wiring fault and throws `Adapter not wired: gateCheckResultsStore` (the `latestRuleFileHash` pattern), never a silent empty list. Production wiring: `wireGateCheckResults(pool)` already sets `pgStore`, which now carries the two methods, and `server.js` registers the route; the wiring is proved behaviourally by T29 (the real server serves a signed-in person a 200 page and redirects a signed-out one) and T36 (rows saved through the wired fake database come back counted, paged and ordered), not by checking that a function reference was assigned. The implementation plan names the registration as a separate task |
| H-INF, H-MIG | Infrastructure and migration | n/a | No new infrastructure, no migration, no schema change; both indexes exist |
| H-DESIGN | Design colours | OK | The pipeline-state entry will carry `hasDesignSystemTrack: true` (in the hand-off), so the check applies. `node scripts/check-design-tokens.js src/web-ui/routes/gates.js` exits 0 on the unchanged file (run 2026-12-21: "no non-token colors found"); `gates-results.js` is new and judged in full. The coding agent MUST run `node scripts/check-design-tokens.js <file> --base origin/master` on every changed or created file holding CSS or markup colours, at build and again before the pull request, each exiting 0. Structural 768 pixel compliance is the owner's manual review (scenario 10), not the builder's to declare |
| H-GATELIST | Check list | OK | `node scripts/check-gate-list.js` exits 0 ("OK: 124 entries match the sources", run 2026-12-21); the story cites no line of the files it edits in `governance/check-list.json`. Run again after the build |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | OK | Declared stable |
| W3 | MEDIUM review findings | OK | None open |
| W4 | Verification script reviewed | Warn | Not yet read by the owner. 12 scenarios; 10 to 12 are manual or need a real database |
| W5 | Uncertain test gaps | Warn | (a) Playwright could not be run at planning time: E1 to E5 have never run against a built page; the first run may need the spec adjusted within its stated scope. (b) AC11b (the plan on real PostgreSQL) is manual evidence, not a test; if no real database is available the pull request must say "not run". (c) The fake test database and the real driver differ in value shapes; T34 and T35 pin the real shapes with a pool double, but no test ran against a real driver at planning time |
| W6 | Sizing | Warn | 23 criteria, 48 tests, rating 2 (one page, one module, no migration). Large by count; most criteria are one assertion. The four layout criteria and the capability matrix entry could be a second story if the owner prefers (owner item 3) |
| W7 | Known limits stated in the story | Warn | Within one run the checks appear in reverse order (stored a millisecond apart, newest first); the feature query's cost grows with the organisation's own row count (acceptable for thousands of rows); no run grouping; no product shown |
| W8 | Test file running time | Warn | The unit file must stay under about 30 seconds alone (the runner stops a file after 120000 ms). T29 starts the real server in a child process (a few seconds); no other test starts a server. Do not run `npm test` or `scripts/run-all-tests.js` in a worktree |
| W9 | Lesson carried from gac-s10c4b | Warn | A new browser spec must be in `tests/e2e/capability-matrix.json` (H4 checks it); the full suite failed for this reason once |
| W10 | Existing gates view tests | Warn | `routes/gates.js` gains a link in the gates view. The builder runs `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s10b2b1-gates-view-notices.js`, `tests/check-gac-s10c4a-gates-settings.js`, `tests/check-gac-s10c4b-gates-states.js` and `tests/check-gac-s4-web-check-results.js` and `tests/check-gac-s10b2a-rule-columns.js`, each passing. A scan of these files at planning time found no assertion on the count of links on the page, but they were not run |

## Open owner items (answer at sign-off; none blocks the build)

1. **Wording of the labels.** The two owner sentences are kept exactly (AC5, AC6). AC7 adds five fixed sentences, `Organisation rule file`, `hash not recorded`, `Rule file state not recognised.` and the page sentences. Recommendation: accept as written; a change is a one-line edit in the module and its test.
2. **The 320 pixel scope (AC20).** The whole document is asserted at 1024, 768 and 767; at 320 only the page's own container, because the shell was never asserted at 320 (the same scope you accepted for gac-s10c4b on 2026-12-19). Recommendation: accept.
3. **Sizing.** Keep as one story (recommended; one page and one module) or split the four layout criteria, the visual spec and the matrix entry into a second story.
4. **Who may open the page.** Any signed-in person of the organisation, including a viewer, as for the gates view; it is read only. Recommendation: accept.
5. **Page sizes and time format.** 25 features and 50 rows a page; times as ISO 8601 text, as on the gates view. Recommendation: accept.
6. **Order within one run.** Newest first puts the checks of one run in reverse order. Recommendation: accept; a run identifier would be a later change to the table.
7. **Product shown on a row.** Not shown (out of scope). Recommendation: leave for a later request; the feature name and the label answer the audit question.
8. **Real database evidence (AC11b).** Needs someone with the staging database to run the plan check (scenario 11) and the 5000 row check (scenario 12). Recommendation: the builder runs them on staging when the pull request is ready, or says "not run".
9. **Release.** The new link on the gates view makes the page visible at once. Recommendation: no release flag is needed beyond the usual record after merge; there is no paired story.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: List recorded check results by feature, with the rule file labels for older rows - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s20.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s20-test-plan.md
Verification script: artefacts/2026-12-14-gates-audit-configurable-checks/verification-scripts/gac-s20-verification.md
Contract: artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s20-dor-contract.md
Merge first: nothing. Pull master and confirm gate-check-results.js exports latestRuleFileHash, gates-settings.js exists and runAndRecord throws without rules.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the criteria.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s20-plan.md; the route registration in server.js is its own task, separate from the handler), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s20-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json.
- Do not run npm test or scripts/run-all-tests.js in a worktree. Run only: tests/check-gac-s20-results-list.js (new), the seven existing files named in warning W10, and the Playwright spec with `npx playwright test tests/e2e/gac-s20-results-list.spec.js`; report real results including failures. Set NODE_PATH to the main checkout's node_modules.
- Confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn.
- The tenant comes only from req.session.tenantId and is the first condition of both statements; it is bound, never put in the statement text. The module also drops any row whose tenant_id differs.
- Statements exactly as in the story's Index constraint: one SELECT each, named columns, no SELECT *, LIMIT and OFFSET bound, no COUNT over the table; read limit + 1 rows to know whether a next page exists. Store methods on pgStore; a store lacking them throws "Adapter not wired: gateCheckResultsStore", never returns an empty list.
- Fake test database (src/web-ui/adapters/fake-test-db.js): add the two answers BEFORE the existing by-feature prefix branch (that branch would otherwise answer the new row query unpaged), honouring order, limit and offset. Convert recorded_at (a Date from the real driver) to an ISO 8601 string and COUNT(*) (text) to a number in the module or store; never assume the fake's shapes.
- Labels exactly as in AC5 to AC7; a stored state value never appears on the page unless it is a known state. Escape every stored value with escHtml; percent-encode the feature in links; the token never appears; no statement or error text in the page; the log line carries no row data.
- Read only: no INSERT, UPDATE or DELETE anywhere in the new code; register GET only behind authGuard.
- Design: new CSS uses design tokens only; one table row per result above 768px, stacked with a label before each value at 768px and below (the pattern of gates-settings.js); text that cannot break (hash, long names) wraps. Run `node scripts/check-design-tokens.js <file> --base origin/master` on every changed or created file with CSS or markup colours, at build and before the pull request; each must exit 0. Do not declare structural 768 pixel compliance: that is the owner's manual review.
- B2 classification: AC18 to AC21 are verified by tests/e2e/gac-s20-results-list.spec.js at 320, 767, 768 and 1024 pixels (2 pixel tolerance, block level scope; at 320 the page's own container only). Add the spec to tests/e2e/capability-matrix.json (capability diagrams, lane extended). Do not claim the spec passed unless you ran it and saw it pass.
- Do not edit playwright.config.js, governance/check-list.json, gates-settings.js, readResults, latestRuleFileHash or the table; run node scripts/check-gate-list.js and expect OK.
- Do not edit .github/pipeline-state.json or anything under workspace/; the orchestrator does that.
- Do not claim real database behaviour was proved unless verification scenario 11 was run on a real PostgreSQL database; otherwise write "not run".
- Open a draft pull request; do not mark it ready for review; put `Fixes` lines only if an issue exists.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead. Given in conversation as "Sign off on all nine as recommended" to "As engineering lead, do you sign off gac-s20 to be built on those nine recommended answers?" (the nine owner items of this definition of ready, each taken as the recommended answer stated against it). The answer was given in the session before it paused at a usage limit, around the change of date between 2026-12-21 and 2026-12-22; it was written into this record on 2026-12-22, so the exact calendar day of the answer is not recorded here.

Sign-off question for the owner: As engineering lead, do you sign off gac-s20 to be built, and do you accept the open owner items 1 to 9 as recommended?
