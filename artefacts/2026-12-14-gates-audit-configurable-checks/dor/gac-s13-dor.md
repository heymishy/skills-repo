## Definition of Ready: Declare an organisation's CI checks and show them in the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s13-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s13-review-3.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s13-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list of files a test needs: its "will not be built" list names behaviours, stories and the files `src/enforcement/cli-outer-loop.js` (and, where stated, `governance/check-list.json` or the gates drawing modules), and the test plan asserts nothing against those files except that they are unchanged or still valid, so no test needs a file the contract excludes.
**schemaDepends:** []
**Merge first:** gac-s18a and gac-s18c must be merged first (the reader, then the resolver carrying `ciChecks`).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 10 acceptance criteria in Given/When/Then form; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 3 PASS, 0 HIGH, 2 MEDIUM (answered in the story and put to the owner) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 10 of 10 criteria covered (35 numbered tests plus 5 browser tests); merge order as above |
| H9 | Architecture constraints | ✅ | Populated; ADR-013 respected; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | ✅ | AC9 is layout dependent: classified as an automated visual regression test (Playwright spec named in the contract), widths 320, 767, 768 and 1024 pixels; RISK-ACCEPT not chosen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter is added |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable (no migration, no infrastructure) |
| H-DESIGN | Design colours | ✅ | `hasDesignSystemTrack` true; `node scripts/check-design-tokens.js` must exit 0 on the new and edited modules (named in the contract) |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Every MEDIUM is answered in the story or listed as an owner question below; none is open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ✅ | None open in the plan |
| Other | Sizing | ⚠️ | 10 criteria, 40 tests, complexity 2. One new module, two small edits and one browser spec. |
| Other | Layout classification | ⚠️ | AC9 is classified as an automated visual regression test (geometry assertions); the owner's own manual 768 pixel structural review remains a separate recorded step (verification scenario 7), as for gac-s10c4b. |
| Other | Capability matrix | ⚠️ | The new browser spec must be listed once, with a lane, in `tests/e2e/capability-matrix.json` (the miss of gac-s10c4b). |
| Other | Reading of "on the diagram" | ⚠️ | The story shows declared checks in a block and by a text line under the stage, and draws no new line in the diagram; owner question 1. |

## Open questions for the owner (each with a recommended answer)

Q1. "Show them on the diagram" is read as a separate block plus a `Declared guard` text line under the guarded stage, with no new line drawn into the hand-laid diagram (which has fixed coordinates in a wide and a narrow form). Recommended: accept now; draw lines in a later story only if asked.
Q2. A declared check can guard only one stage (one optional `guards`), as the accepted spike says. Recommended: yes.
Q3. The declared block is shown only in states `file` and `no-file`; other states show nothing about declared checks. Recommended: yes (the file is not in force there).
Q4. Build order: gac-s18a, then gac-s18c (the resolver field), then this story. Recommended: yes (one place changes the resolver).

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Declare an organisation's CI checks and show them in the gates view - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s13-test-plan.md
Merge first: gac-s18a and gac-s18c must be merged first (the reader, then the resolver carrying `ciChecks`).

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s13-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s13-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s13 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- ADR-013: add no interpretation; read only `ciChecks` from the resolved object. Show every value through `escHtml`.
- Add the new Playwright spec to `tests/e2e/capability-matrix.json` in the same commit.
- Run `node scripts/check-design-tokens.js <file> --base origin/master` on the new and the edited module; it must exit 0.
- Run `node tests/check-gac-s13-declared-ci.js`, the four unchanged gates view tests of the contract, and the browser spec.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s18a, gac-s18b, gac-s18c and gac-s13 to be built on those answers?" (the recommended answers to the author's questions as put to the owner: (1) in gac-s18b, field-filled compares the label ignoring case and spaces and judges the first occurrence, a heading inside a fenced code block counts, and an artefact over 1 MB gives not-run and never a failure; (2) added checks run in runAndRecord after the platform validator and not inside validate(); (3) a block-mode added check refuses at all five stages, warn never refuses, and the text of a rejected entry is stored as null; (4) the diagram shows a block and a Declared guard text line with no new line drawn, lines to be drawn later only if asked; build order gac-s18a with gac-s18b, then gac-s18c, then gac-s13). The reviews of these stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
