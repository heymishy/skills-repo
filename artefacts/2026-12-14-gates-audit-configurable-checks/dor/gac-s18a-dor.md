## Definition of Ready: Read version 2 of an organisation's rule file: added checks and declared continuous integration checks

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18a-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s18a-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18a-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list of files a test needs: its "will not be built" list names behaviours, stories and the files `src/enforcement/cli-outer-loop.js` (and, where stated, `governance/check-list.json` or the gates drawing modules), and the test plan asserts nothing against those files except that they are unchanged or still valid, so no test needs a file the contract excludes.
**schemaDepends:** []
**Merge first:** None (gac-s10a1 and gac-s10c1b are merged). gac-s18b may be built in parallel; gac-s18c, gac-s13, gac-s11 and gac-s14 wait for this story.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 11 acceptance criteria in Given/When/Then form; complexity 2; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 1 PASS, 0 HIGH, 2 MEDIUM (both applied or listed) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 11 of 11 criteria covered (69 numbered tests plus 3 hygiene checks); merge order as above |
| H9 | Architecture constraints | ✅ | Populated; ADR-013 respected; no Category E HIGH finding |
| H-E2E | Browser-dependent ACs | — | None: no criterion is CSS-layout-dependent |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter is added |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable (no migration, no infrastructure) |
| H-DESIGN | Design colours | — | No screen |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | Every MEDIUM is answered in the story or listed as an owner question below; none is open |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W5 | Uncertain test gaps | ✅ | None open in the plan |
| Other | Sizing | ⚠️ | 11 criteria, about 72 tests, complexity 2. One pure function and its three amended test files; one pull request. |
| Other | Existing tests amended | ⚠️ | The three files named in the test plan change only their expected reason text (and T31 of gac-s10a1 moves); the builder must not change any other assertion. If one of them breaks for another reason that is a finding, not an edit. |
| Other | Frozen version 1 behaviour | ⚠️ | AC1 is guarded by T1 to T6 plus the unchanged gac-s10a1 and gac-s10a2 tests; there is no frozen fixture file because the interpreter has no state. |

## Open questions for the owner (each with a recommended answer)

Q1. AC2 accepts the written form `2.0` as version 2 (it is the whole number 2 once read, as `4.0` is for a threshold). Recommended: yes, accept.
Q2. A rejected entry stores its value given cut to 100 characters, as version 1 does; the story does not hide the value in the file text that is shown elsewhere. Recommended: yes (gac-s18c AC8 stores null for message and description values).
Q3. Whether `reference/tenant-rules-format.md` gets its version 2 section in this pull request (the contract says yes). Recommended: yes, so the format document and the code change together.

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Read version 2 of an organisation's rule file: added checks and declared continuous integration checks - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18a-test-plan.md
Merge first: None (gac-s10a1 and gac-s10c1b are merged). gac-s18b may be built in parallel; gac-s18c, gac-s13, gac-s11 and gac-s14 wait for this story.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s18a-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s18a-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s18a <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- `src/enforcement/tenant-rules.js` is the only place a rule file is interpreted (ADR-013); add no other reader. Build entries as fresh plain objects field by field (never `Object.assign` or spread from the parsed file).
- Amend only the three named existing test files and only as the test plan lists.
- Run `node tests/check-gac-s18a-read-v2.js`, `node tests/check-gac-s10a1-tenant-rules-function.js`, `node tests/check-gac-s10b1c1-confirm-refusal.js`, `node tests/check-gac-s10c1b-cli-thresholds.js` and `node scripts/check-gate-list.js`.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s18a, gac-s18b, gac-s18c and gac-s13 to be built on those answers?" (the recommended answers to the author's questions as put to the owner: (1) in gac-s18b, field-filled compares the label ignoring case and spaces and judges the first occurrence, a heading inside a fenced code block counts, and an artefact over 1 MB gives not-run and never a failure; (2) added checks run in runAndRecord after the platform validator and not inside validate(); (3) a block-mode added check refuses at all five stages, warn never refuses, and the text of a rejected entry is stored as null; (4) the diagram shows a block and a Declared guard text line with no new line drawn, lines to be drawn later only if asked; build order gac-s18a with gac-s18b, then gac-s18c, then gac-s13). The reviews of these stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
