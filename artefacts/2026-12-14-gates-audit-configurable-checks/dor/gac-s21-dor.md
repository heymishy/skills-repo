## Definition of Ready: Make runAndRecord refuse to run when a checked stage is given no rules

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s21-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s21-review-1.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s21-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. The contract's exclusion list names `routes/journey.js` and `routes/products.js` as not edited; the plan asserts against both only through running them (the handler tests T27 to T42 call the real handler and relay), never against a change to them, so neither is a required touchpoint. The one merged test the plan requires to change (`tests/check-gac-s4-web-check-results.js`, one property) is in the contract's edit list.
**schemaDepends:** []
**Merge first:** nothing outstanding. gac-s10b2a, gac-s10b1c1 and gac-s10c2 are merged (checked 2026-12-21: remote master `d8eb0b51a` holds their code, and `runAndRecord` carries the `productId` and `rules` arguments).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | 20 acceptance criteria in Given/When/Then form; complexity 1; scope Stable |
| H7 | No unresolved HIGH review findings | ✅ | Run 1 PASS, 0 HIGH, 5 MEDIUM and 7 LOW, all applied to the story (see its "Review findings answered") |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | 20 of 20 criteria covered by 48 numbered tests (T1 to T48) plus the listed existing files run alone; every upstream story is merged |
| H9 | Architecture constraints | ✅ | Populated (ADR-013 respected, the checked stages, where the check sits, what counts as missing, the error, every real caller, what a throw does, what stays unchanged, the listed contract change) |
| H-E2E | Browser-dependent ACs | — | None. B2 (the CLAUDE.md rule that every layout-dependent criterion is classified at definition of ready): no criterion is CSS-layout-dependent because the story has no screen. No end-to-end tooling or RISK-ACCEPT needed |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential; profile exists at artefacts/2026-12-14-gates-audit-configurable-checks/nfr-profile.md, no named regulatory clause |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner (read from the discovery file) |
| H-ADAPTER | Injectable adapter wiring | — | No adapter is introduced or changed. The existing results store adapter (`setStore`, unwired stub that throws) is untouched; AC5 and AC6 prove the new check comes before the unwired-store paths |
| H-INF, H-MIG | Infrastructure and migration | — | Not applicable: no migration or column change (the story states and the plan checks that nothing about the table changes) |
| H-DESIGN | Design colours | — | Not applicable: no screen or markup change; no `hasDesignSystemTrack` flag on the pipeline-state entry, which is correct |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | All five run 1 MEDIUM findings are answered in the story; none open |
| W-OWNER | Owner confirmations E1 to E5 in reference/gac-s21-owner-confirmations.md | ⚠️ | Unanswered; the story assumes every recommendation. E1 (how a throw surfaces; the alternative adds a `journey.js` edit and moves cited lines) and E2 (whether `{}` counts as rules) change criteria (AC15, AC20) if answered the other way; E3 to E5 change little. Answers or an explicit deferral are needed before sign-off |
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner. It has 6 scenarios |
| W5 | Guards | ⚠️ | 28 of the 48 tests pass before any edit (the regression guards: T18 to T40, T42, T43, T44, T48 and T45 once the file exists); 20 fail first (T1 to T17, T41, T46, T47). The builder confirms that red set before coding |
| W6 | Wide re-run set | ⚠️ | AC18 asks for every test file that drives the gate confirm handler (about 67 files) to be run alone before the pull request, because the proof that no real path breaks rests on recorded calls from six files. A failing file is compared with current master first |
| W7 | Merge with current master | ⚠️ | The new tests read live source and freeze no copy of any file other stories edit, so they pass on a merge with current master; the builder pulls master before creating the worktree |
| W8 | Handler timing | ⚠️ | The new file must run alone in well under 30 seconds (the suite runner stops a file after 120 seconds); T39 (the relay) is the heaviest and is measured first |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Make runAndRecord refuse to run when a checked stage is given no rules - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s21-test-plan.md
Merge first: nothing outstanding (gac-s10b2a, gac-s10b1c1 and gac-s10c2 are merged; remote master d8eb0b51a, checked 2026-12-21). Pull master before creating the worktree.

Goal:
Make every test in the test plan pass, writing the failing tests first and confirming the red set (T1 to T17, T41, T46, T47) before coding. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder as gac-s21-plan.md), skills/tdd or skills/subagent-execution, skills/implementation-review (the orchestrator saves the record as gac-s21-implementation-review.md after an independent review), skills/verify-completion, skills/branch-complete. Produce every inner loop artefact listed in governance/inner-loop-artefacts.json. A step is skipped only when the owner says so; only after that say-so is the line `Skip: gac-s21 <artefact-id>, approved by <name>` written in this feature's decisions.md.
- Change only the files in the contract: src/web-ui/modules/gate-check-results.js, tests/check-gac-s4-web-check-results.js (one property in the H1 test's direct call; nothing else) and the new tests/check-gac-s21-run-and-record-requires-rules.js. Do not touch routes/journey.js, routes/products.js, buildRows, ruleColumns, settingsForGate, THRESHOLD_GATES, STAGE_GATES, the migration, any column, governance/check-list.json or the fake database.
- The check: in runAndRecord, after the unchecked-stage return and before the test-mode skip, reject with a plain Error whose message is exactly `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.` when rules is not a non-null, non-array object. No value from the call goes into the message; no extra properties on the error. Any object is accepted, including an empty one.
- Do not run npm test or scripts/run-all-tests.js in a worktree (tests in it run git pull and git commit); run the new file and every test in the plan's "must be run" list alone, plus every other file under tests/ containing gate-confirm or handlePostGateConfirm.
- Never freeze a copy of a file other stories edit; read live source. Normalise CRLF to LF before matching text. Keep the new file well under 30 seconds alone.
- Run `node scripts/check-journey-fixture-usage.js tests/check-gac-s21-run-and-record-requires-rules.js` before the pull request (T45). Build every request in the new test file with journeyFixture from tests/helpers/journey-fixture.js. The new test file writes nothing under tests/ or tests/fixtures/ and restores NODE_ENV and every replaced export in a finally block.
- Once the story's worktree exists, confirm the absolute path includes .worktrees/<slug>/ before the first edit of any new turn or after a context summary.
- State and artefact bookkeeping for this story is applied on master after the pull request merges (node bin/skills advance), not on the branch.
- Open a draft pull request; do not mark it ready for review; name the story in the description.

Oversight level: High
```

## Sign-off

**Oversight level:** High (the epic changes what an organisation can enforce and how work is blocked)
**Sign-off required:** Yes, named sign-off before building
**Proceed:** Yes
**Signed off by:** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Yes" to "should C1 stay as proposed (definition-of-done only), or be widened to all seven gates with the spellings pinned from the state file, and do you sign off all three stories to be built?" (the three stories were gasb-s1, tsu-s1 and gac-s21). The "Yes" is recorded as the sign-off of gac-s21. Items E1 to E5 of reference/gac-s21-owner-confirmations.md were presented with a recommendation each and the owner did not answer them separately: the contract's default scope, which follows those recommendations, applies.

Sign-off question for the owner: As engineering lead, do you sign off gac-s21 to be built?

Items the owner is asked to answer or accept alongside the sign-off (none blocks the build): owner confirmations E1 to E5 in `reference/gac-s21-owner-confirmations.md`, each with a recommendation (E1 leave the handler alone; E2 any object counts as rules; E3 check before the test-mode skip; E4 plain Error with a fixed message; E5 a new test file rather than editing the gac-s10b2a file).
