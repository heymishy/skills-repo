## Definition of Ready: Apply an organisation's stricter stage modes on the web

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c2-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c2-review-5.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-18

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c2-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list (its out-of-scope list names behaviours and stories, not files), so no file a test in the plan needs is excluded; every file the plan reads or edits is listed in the estimated touch points.
**schemaDepends:** []
**Merge first:** gac-s10a2 and gac-s10c1a must be merged first (and so gac-s10a1, gac-s10b1a, gac-s10b1b, gac-s10b1c1). gac-s10c1b must also be merged first although the story does not declare it: AC10 and its plan reuse the fixture root `tests/fixtures/gac-s10c1b/` created there (an undeclared dependency found while writing this record; the build order already puts gac-s10c1b first).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 14 acceptance criteria in Given/When/Then form; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (answered in the story); run 6 edits applied from the test plan |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 14 of 14 criteria covered (53 tests); gac-s10a2 and gac-s10c1a must be merged first, gac-s10c1b for its fixtures; gac-s4 is merged |
| H9 | Architecture constraints | ✅ | Populated; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent; no end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter introduced. Reader doubles come from the existing seam; the production wiring is gac-s10b1c2 |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable |
| H-DESIGN | Design colours | ✅ | `journey.js` and `gate-check-results.js` pass `scripts/check-design-tokens.js --base origin/master` today (run 2026-12-18). The story changes no screen: the 422 body gains `mode: 'block'` and the existing refusal wording is reused, and the board shows the 422 through its existing path (read through `vm`). Run the command again on both edited files before the pull request |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Run 5 PASS, 0 HIGH, 1 MEDIUM (answered in the story); every MEDIUM is answered in the story's "Review findings answered" section, none open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ⚠️ | Open gaps in the plan, none blocks: the modes file cache must be cleared by both `setModesPath` and `setPlatformDir` (T37, T38 and T47 fail if it is not); the existing gac-s4 test calls `setModesPath` with several files in one process and must run unchanged (T27 and T42); the plan reuses the gac-s4 constants and the gac-s10c1b fixtures |
| Other | Sizing | ⚠️ | 14 criteria, 53 tests, complexity 2, scope Stable. The story allows folding into gac-s10c1a; decided here: keep it separate so the mode behaviour is reviewed alone, with its test file requiring nothing from gac-s10c1a's |
| Other | Guards | ⚠️ | AC7 (`readCheckModes` keeps its shape and existing tests pass), AC10 (the command line is unchanged by an organisation mode) and AC12 (check list) pass before any edit. No separate negative control is stated for AC7 and AC10; accepted because AC10 duplicates assertions in gac-s10c1b and the other criteria fail before code |
| Other | Wording to read carefully | ⚠️ | The story says the 422 for a `block` stage is "not the 502 refusal of gac-s10b1c1"; gac-s10b1c1 uses several statuses (502, 504, 422, 404, 503) for unreadable files, so read it as "not the rule-file refusal". The wording is documentation only |
| Other | Dependency on gac-s10a2's edits | ⚠️ | This story relies on gac-s10a2 having made `readCheckModes` call `readModesFile` and re-exported `setModesPath` from `platform-floors.js` (decided in gac-s10a2's record). If those edits are missing, add them here and tell the owner |
| Other | Uncertain items | ⚠️ | None open in the plan. The owner's rule that an organisation can only tighten a mode and definition of ready can never be weakened is already decided |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Apply an organisation's stricter stage modes on the web - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c2-test-plan.md
Merge first: gac-s10a2 and gac-s10c1a must be merged first (and so gac-s10a1, gac-s10b1a, gac-s10b1b, gac-s10b1c1). gac-s10c1b must also be merged first although the story does not declare it: AC10 and its plan reuse the fixture root `tests/fixtures/gac-s10c1b/` created there (an undeclared dependency found while writing this record; the build order already puts gac-s10c1b first).

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s10c2-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s10c2-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s10c2 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- The mode reaches `runAndRecord` only through the `rules` argument (`rules.settings.modes[stage]`); the body's `mode` and the recorded row's mode must be the same value (AC8, AC14). A file can never lower a mode: interpretation (gac-s10a1) rejects it and this story re-tests it at the surface.
- One modes source: `platform-floors.js` owns `setModesPath` and `gate-check-results.js` re-exports it; `readCheckModes(file)` keeps its shape `{ modes, failedClosed, problem }` and its optional file argument. Do not add a second fail closed reader.
- For definition of ready add `mode: 'block'` to the second 422 body and keep its other fields (`error`, `exitCode`, `detail`, `gateUrl`, `gateName`) unchanged.
- Run `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c2-web-modes.js` and the design-token command on both edited source files before the pull request.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes, once the owner signs off
**Signed off by:** Hamish King, as engineering lead, 2026-12-18. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s10a1, gac-s10a2, gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10c1a, gac-s10c1b and gac-s10c2 to be built, confirming every item in the confirmations file as recommended?" The items confirmed are listed in reference/gac-s10-group-owner-confirmations.md and recorded in decisions.md.
