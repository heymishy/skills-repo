## Definition of Ready: Run an organisation's added checks on the web, record each result, and refuse the move on when a blocking one fails

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18c-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s18c-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18c-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list of files a test needs: its "will not be built" list names behaviours, stories and the files `src/enforcement/cli-outer-loop.js` (and, where stated, `governance/check-list.json` or the gates drawing modules), and the test plan asserts nothing against those files except that they are unchanged or still valid, so no test needs a file the contract excludes.
**schemaDepends:** []
**Merge first:** gac-s18a and gac-s18b must be merged first.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 11 acceptance criteria in Given/When/Then form; complexity 3; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 1 found 1 HIGH (check list citations of journey.js), fixed; run 2 PASS, 0 HIGH, 0 MEDIUM, 3 LOW |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 11 of 11 criteria covered (53 numbered tests plus 4 hygiene tests); merge order as above |
| H9 | Architecture constraints | ✅ | Populated; ADR-013 respected; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter is added; the differentiating wiring test is T48 (two organisations record different rows through the real resolver and runner) |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable (no migration, no infrastructure) |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Every MEDIUM is answered in the story or listed as an owner question below; none is open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ✅ | None open in the plan |
| Other | Sizing | ⚠️ | 11 criteria, about 57 tests, complexity 3. It changes the confirm handler, the results module and the resolver; the refusal must hold at five stages. One pull request, commit in this order: resolver fields, row building, runner, refusal block with the check list refresh. |
| Other | Check list citations | ⚠️ | `src/web-ui/routes/journey.js` is cited by 14 entries of `governance/check-list.json`; the journey edit must be minimal and the same commit refreshes those line numbers (`node scripts/check-gate-list.js` exits 0). This is the one place a careless edit fails CI. |
| Other | Definition of ready refusal order | ⚠️ | AC5 refuses a blocking added failure at definition of ready before that stage's own validate call. When the platform also fails, the platform's own refusal text is unchanged (T37). |
| Other | Result vocabulary | ⚠️ | Unjudged added checks are saved as `not-run`, the platform's own word; no new value appears in the results table. |
| Other | Shared resolver field list | ⚠️ | gac-s19 also amends the `FIELDS` list of the resolver test; whichever merges second amends it again. |

## Open questions for the owner (each with a recommended answer)

Q1. A `block` added check refuses at all five stages including definition of ready, and a `warn` one never refuses even at a stage whose platform mode is block. Recommended: yes (the accepted spike 4.6 point 3).
Q2. Where do the added checks run? In `runAndRecord` after the platform validator, reading the confirmed file from disk, not inside `cli-outer-loop.js` `validate()` as the spike's code sketch (4.9) says. Recommended: yes, because it leaves the validator, its recorded rule version and the frozen verdict fixture untouched; gac-s18e calls the same judge for the command line.
Q3. The `message` and `description` text of a rejected entry is stored as null in the applied settings (as the note is). Recommended: yes (it keeps organisation text out of the results table).
Q4. Rows of added checks use the platform result words and the check's own mode in the existing `mode` column; the "organisation" label is derived from the `org-check:` prefix, no new column. Recommended: yes (spike 4.7).

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Run an organisation's added checks on the web, record each result, and refuse the move on when a blocking one fails - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18c-test-plan.md
Merge first: gac-s18a and gac-s18b must be merged first.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s18c-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s18c-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s18c <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- ADR-013: do not edit `src/enforcement/cli-outer-loop.js`. Judge only through `evaluateAddedChecks`.
- Keep the edit to `src/web-ui/routes/journey.js` to one helper call and one refusal block; refresh the cited lines of `governance/check-list.json` in the same commit; run `node scripts/check-gate-list.js`.
- Before the first edit of any new turn confirm the target path includes `.worktrees/<slug>/`.
- Run `node tests/check-gac-s18c-web-added-checks.js` and the unchanged files listed in the contract (the refusal file `tests/check-gac-s10b1c1-confirm-refusal.js` is slow; run it once).
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s18a, gac-s18b, gac-s18c and gac-s13 to be built on those answers?" (the recommended answers to the author's questions as put to the owner: (1) in gac-s18b, field-filled compares the label ignoring case and spaces and judges the first occurrence, a heading inside a fenced code block counts, and an artefact over 1 MB gives not-run and never a failure; (2) added checks run in runAndRecord after the platform validator and not inside validate(); (3) a block-mode added check refuses at all five stages, warn never refuses, and the text of a rejected entry is stored as null; (4) the diagram shows a block and a Declared guard text line with no new line drawn, lines to be drawn later only if asked; build order gac-s18a with gac-s18b, then gac-s18c, then gac-s13). The reviews of these stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
