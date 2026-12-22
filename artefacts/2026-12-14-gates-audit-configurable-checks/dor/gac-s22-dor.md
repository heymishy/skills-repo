## Definition of Ready: The pipeline state integrity script rejects a bad gateChecks record

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s22-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s22-review-2.md (run 1: `gac-s22-review-1.md`)
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-22

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s22-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract's exclusion list names `.github/pipeline-state.schema.json`, `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-advance.js` and `.github/pipeline-state.json` as not edited; the test plan asserts against them only by reading them (T6, T7, T73 to T75) and hashing them (T78), never against a change to them, so none is a required touchpoint.
**schemaDepends:** []
**Merge first:** nothing outstanding. gac-s17a is merged (its record and schema are on master f75aeb556, checked 2026-12-22).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 9 acceptance criteria in Given/When/Then form; complexity 1; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 1 PASS (0 HIGH, 4 MEDIUM applied), run 2 PASS (0 HIGH, 0 MEDIUM); both by the same AI session as the story, not independent |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 9 of 9 criteria covered by 78 numbered tests (T1 to T78) plus the 8 existing files run alone; upstream gac-s17a merged; no schema change |
| H9 | Architecture constraints | ✅ | Populated: the rule id and severity, where it runs, the full list of what is checked, which bounds are the story's own decision, reporting and message limits, prototype key handling, backward compatibility, which scripts and tests list the rules, contract limits and test hygiene lessons |
| H-E2E | Browser-dependent ACs | - | None. B2 (the CLAUDE.md rule that every layout-dependent criterion is classified at definition of ready): no criterion is CSS-layout-dependent because the story has no screen |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | - | No adapter is introduced or changed |
| H-INF, H-MIG | Infrastructure and migration | - | Not applicable |
| H-DESIGN | Design colours | - | Not applicable: no screen; no `hasDesignSystemTrack` flag |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | All four run 1 MEDIUM findings are answered in the story; none open |
| W-OWNER | Owner confirmations Q1 to Q6 in reference/gac-s22-owner-confirmations.md | ⚠️ | Unanswered; the story assumes every recommendation. Q1 (hard failure) and Q2 (the bounds) change criteria if answered the other way (AC2 to AC4 rows, AC7); Q3 changes the gate name rows; Q4 to Q6 change little |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner. It has 6 scenarios |
| W5 | Guards | ⚠️ | 10 of the 78 tests pass before any edit (T1 to T7, T73, T75, T78: guards and controls); 68 fail first. The builder confirms that red set before coding |
| W6 | Wide re-run set | ⚠️ | The 8 other files that run or read the script must be run alone before the pull request; a failure is compared with current master first |
| W7 | Merge with current master | ⚠️ | The tests read live source and freeze no copy of any file other stories edit; the builder pulls master before creating the worktree. The real state file grows as stories advance; T6 and T7 read it live |
| W8 | Child process timing | ⚠️ | Seven child process runs plus startup; the builder measures the file alone and, if it is over about 20 seconds, merges groups before anything else |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: The pipeline state integrity script rejects a bad gateChecks record - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s22-test-plan.md
Merge first: nothing outstanding (gac-s17a is merged). Pull master before creating the worktree.

Goal:
Make every test in the test plan pass, writing the failing tests first and confirming the red set (68 tests, every refusal row and the C30 assertions) before coding. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s22-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s22-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s22 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Change only the files in the contract: scripts/check-pipeline-state-integrity.js, the new tests/check-gac-s22-state-integrity-gatechecks.js and the new plan. Do not touch .github/pipeline-state.schema.json, src/enforcement/cli-gate-advance.js, src/enforcement/cli-advance.js, .github/pipeline-state.json, VALID_FEATURE_STAGES, any other rule or any existing test.
- The rule: C30, level fail, strict to the subschema, the nine checks and bounds as in the story, own keys only (Object.keys, hasOwnProperty.call), nothing assigned to a key from the data, fixed reason sentences, no data value in any message except the feature slug, the story id and a gate name cut to 40 printable characters.
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run the new file and the 8 existing files in the plan alone, and node scripts/check-pipeline-state-integrity.js.
- The new tests build bad records in a temporary folder, write the state as JSON text, run a copy of the script there and never edit the real state file. No test compares any file with origin/master. Any wall-clock value is a hang guard of 60 seconds or more. The file runs alone in well under 30 seconds. Normalise CRLF to LF before matching text.
- The repository is public: describe the work in neutral words in code comments, messages and commit text (record checks, refused keys); never describe a weakness.
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary.
- State and artefact bookkeeping for this story is applied on master after the pull request merges (node bin/skills advance), not on the branch.
- Open a draft pull request; do not mark it ready for review; name the story in the description.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-22. Given in conversation as "Sign off as recommended" to "As engineering lead, do you sign off gac-s22 to be built on those six recommended answers?" (the six owner questions of this definition of ready, each taken as the recommended answer stated against it: Q1 a hard failure; Q2 the bounds the story chooses (at most 8 gate entries; gate names 1 to 64 characters and not __proto__, constructor or prototype; a rule version of 1 to 64 characters; an actor of at most 100 characters; a rule file hash of 1 to 128 characters; at most 50 checks, each name 1 to 100 characters and a result of pass, fail or not-run); Q3 any non-reserved gate name up to 64 characters; Q4 the schema left untouched now, with a later small story adding the same bounds to the schema and a test that the script and the schema agree; Q5 control characters in the actor not checked now; Q6 built before gac-s17b as a build order only). The review of this story was written by the same AI session that wrote it and is not independent; the owner was told this before answering.

Sign-off question for the owner: As engineering lead, do you sign off gac-s22 to be built, and do you accept the recommended answers Q1 to Q6 in `reference/gac-s22-owner-confirmations.md`?
