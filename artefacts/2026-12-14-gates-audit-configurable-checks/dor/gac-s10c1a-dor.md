## Definition of Ready: Apply an organisation's raised thresholds to the definition checks on the web

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c1a-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c1a-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10a2 and gac-s10b1c1 must be merged first (and so gac-s10a1, gac-s10b1a, gac-s10b1b). The build order also puts gac-s10b1c2 before this story; merge it first so production never has the refusal without the wired reader.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 16 acceptance criteria in Given/When/Then form; complexity 3; scope Unstable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 3 MEDIUM (answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 16 of 16 criteria covered (56 tests); gac-s10a2 and gac-s10b1c1 must be merged first; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter introduced. The tests wire reader doubles through the existing `setReadTenantRulesFile` seam and the real validator through `setValidate`; the production wiring is gac-s10b1c2 |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | ✅ | `journey.js` and `gate-check-results.js` pass `scripts/check-design-tokens.js --base origin/master` today (run 2026-12-18). The story adds one sentence of text to the existing warning notice page and the 422 page, no colour; the notice keeps `role="alert"`. Run the command again on both files before the pull request. No `hasDesignSystemTrack` flag is set (text only) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 3 MEDIUM (answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan, none blocks: the consolidated definition limit (AC6 and AC7) is a stated limit documented by a passing test (T8) so a future change is noticed, and needs the owner's acceptance (item C1); about 217 of 786 existing readiness files have no story reference header, so an organisation with a raised file is refused at definition of ready until the file carries one (owner decision, option b; T31 to T34 pin it); the reader and root-listing doubles must return the shapes gac-s10b1a names |
| Other | Sizing and cost | ⚠️ | 16 criteria, 56 tests, complexity 3, Unstable. AC10's replay runs about 570 validator calls twice at site 1 (about 5,700 rows into the fake store) and 20 full confirms at site 2: in memory only, expected well under 30 seconds. The site 2 sample rule (up to 8 failing entries, never fewer than 5 when the fixture has them, the rest passing, 20 in all) is the author's choice (item A15) |
| Other | Fixture drift | ⚠️ | The frozen fixture from gac-s10a2 matches living files by hash and the floors of 40 and 5 fail (do not skip) the test when entries stop matching; regeneration is gac-s10a2's rule and a reviewed pull request |
| Other | Test setup | ⚠️ | `server.js` wires a no-op validator in test mode, so every web test here sets the real validator itself with `setValidate`, wires the store through `fake-test-db.js` and a reader double; with no reader wired the state is `not-read-test-mode` and the raised file is never read. Spies on `runAndRecord` must be installed before `journey.js` is required fresh |
| Other | Guards | ⚠️ | AC11 (check list) partly passes today; T47, T48 and T50 are guards and T49 is the negative control that proves the guard can fail |
| Other | Stated limits | ⚠️ | On the web the definition stage counts criteria across the consolidated definition file (C1); nothing outside the web enforces `definition-complete` (C2); the board's Advance notice does not carry the organisation sentence (A7) |
| Other | Uncertain items | ⚠️ | Not yet accepted by the owner (items A5, A7, A15, C1, C2 in the owner confirmations) |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Apply an organisation's raised thresholds to the definition checks on the web - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1a-test-plan.md
Merge first: gac-s10a2 and gac-s10b1c1 must be merged first (and so gac-s10a1, gac-s10b1a, gac-s10b1b). The build order also puts gac-s10b1c2 before this story; merge it first so production never has the refusal without the wired reader.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10c1a-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10c1a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10c1a <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- Both call sites must receive the same `resolvedRules.settings` object (AC5, asserted with a spy); `settings` travel only in the fifth parameter of `validate`, never in `context`.
- The test file builds every request with `journeyFixture` from `tests/helpers/journey-fixture.js`; run `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c1a-web-thresholds.js`.
- Read the failing check's detail from `validate().checks` and the saved row's result, not from a detail column (the recording columns are gac-s10b2a). Assert the notice sentence as displayed text (entities decoded), not as raw HTML.
- Run `node scripts/check-design-tokens.js src/web-ui/routes/journey.js --base origin/master` and the same for `gate-check-results.js` before the pull request.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
