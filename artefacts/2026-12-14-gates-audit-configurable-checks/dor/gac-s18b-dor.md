## Definition of Ready: Judge an added check with one of four fixed check types, and reserve the identifier prefix

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18b-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s18b-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18b-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract has no must-not-touch file list of files a test needs: its "will not be built" list names behaviours, stories and the files `src/enforcement/cli-outer-loop.js` (and, where stated, `governance/check-list.json` or the gates drawing modules), and the test plan asserts nothing against those files except that they are unchanged or still valid, so no test needs a file the contract excludes.
**schemaDepends:** []
**Merge first:** None. It is testable alone from hand-written entries; gac-s18a supplies real ones.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 11 acceptance criteria in Given/When/Then form; complexity 1; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 1 PASS, 0 HIGH, 3 MEDIUM (two applied, one is three owner questions) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 11 of 11 criteria covered (62 numbered tests); merge order as above |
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
| Other | Sizing | ⚠️ | 11 criteria, 62 tests, complexity 1. One new pure module and one refusal in the check list loader. |
| Other | Author decisions beyond the spike | ⚠️ | Review 1-M3: label comparison and first occurrence for `field-filled`, a heading inside a fenced code block counts, and over 1 MB gives `not-run`. Each is the least strict reading and is asserted as written (T15, T31, T41). |
| Other | Check list tooling | ⚠️ | AC10 edits `src/enforcement/check-list.js` (not cited by the list) and may amend `check-list.schema.json`; `node scripts/check-gate-list.js` must still exit 0. |

## Open questions for the owner (each with a recommended answer)

Q1. `field-filled`: is the label compared ignoring case and surrounding spaces, with the first occurrence judged? Recommended: yes (the spike says only "a line labelled text"; this is the least strict reading).
Q2. Does a heading inside a fenced code block count as a heading for `heading-present`? Recommended: yes for version 2 (the spike says "a markdown heading line"); revisit if a real file shows a false pass.
Q3. An artefact over 1 MB: results are `not-run` with the stated sentence, never a failure. Recommended: yes (the spike: "not judged and the result says so"; an unjudgeable file must not block).

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Judge an added check with one of four fixed check types, and reserve the identifier prefix - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18b-test-plan.md
Merge first: None. It is testable alone from hand-written entries; gac-s18a supplies real ones.

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s18b-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s18b-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json (the plan and the review record). A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s18b <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Keep governance/check-list.json and scripts/check-gate-list.js true
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run your own tests and every test that reads what you change
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary; never trust a bare artefacts/ or src/ path from earlier output
- The module `src/enforcement/added-checks.js` calls `require` for nothing, builds no pattern from text, uses no clock, environment or network, and does not edit `src/enforcement/cli-outer-loop.js`.
- Results use the platform words `pass`, `fail`, `not-run` and carry both `id` and `name` as `org-check:<name>`.
- Run `node tests/check-gac-s18b-added-checks.js`, `node tests/check-gac-s1-check-list.js` and `node scripts/check-gate-list.js`.
- Open a draft pull request; do not mark it ready for review

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off all four as recommended" to "As engineering lead, do you sign off gac-s18a, gac-s18b, gac-s18c and gac-s13 to be built on those answers?" (the recommended answers to the author's questions as put to the owner: (1) in gac-s18b, field-filled compares the label ignoring case and spaces and judges the first occurrence, a heading inside a fenced code block counts, and an artefact over 1 MB gives not-run and never a failure; (2) added checks run in runAndRecord after the platform validator and not inside validate(); (3) a block-mode added check refuses at all five stages, warn never refuses, and the text of a rejected entry is stored as null; (4) the diagram shows a block and a Declared guard text line with no new line drawn, lines to be drawn later only if asked; build order gac-s18a with gac-s18b, then gac-s18c, then gac-s13). The reviews of these stories were written by the same AI session that wrote them and are not independent; the owner was told this before answering.
