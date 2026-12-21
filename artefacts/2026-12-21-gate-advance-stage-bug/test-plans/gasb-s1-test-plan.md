## Test Plan: Every gate advance moves the story or feature to the gate's own pipeline stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21 (reworked the same day for the widened scope)

Tests go in one new plain Node file, `tests/check-gasb-s1-gate-advance-stage.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. The file sets `NODE_ENV=test` before requiring any module, so the journey sync transport is never wired and no network is touched. Two layers keep it cheap and exhaustive:

- **Pure layer (all seven gates).** The build exports one pure helper from `cli-gate-advance.js` (called `stageDefaultFields` in the contract) that takes a gate name and the caller's `field=value` list and returns the list to hand to `advance()`. Most tests run it for every gate in a loop with no files at all.
- **End-to-end layer (three gates).** `gateAdvance()` is called on a throwaway repository root built inside a folder under the repository (the path guard needs the root to contain the state file) for one feature-level gate (`discovery-approved`), one story-level gate with a sequencing rule (`definition-of-done`) and one more story-level gate (`test-plan-complete`), using a minimal artefact the test writes in the shape the existing `check-gav-s1-gate-advance-validation.js` fixtures use. The other gates reach the same single call site, which the verification script confirms by reading the code.

No test reads or copies the live `.github/pipeline-state.json`, `CLAUDE.md` or any file other stories edit. The files read live are `skills/definition-of-done/SKILL.md`, `bin/skills`, the integrity script and the visualiser's stage list, and each is checked by phrases or by extracting a list, never against a stored copy. Expected run time alone: under 5 seconds. Every assertion on a text file first replaces `\r\n` with `\n`, so a Windows checkout passes.

The pinned table the tests assert: `discovery-approved` writes `feature.stage=discovery`, `benefit-metric-active` writes `feature.stage=benefit-metric`, `definition-complete` writes `feature.stage=definition`, `test-plan-complete` writes `stage=test-plan`, `dor-signed-off` and `definition-of-ready` write `stage=definition-of-ready`, `branch-complete` writes `stage=branch-complete`, `definition-of-done` writes `stage=definition-of-done`.

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1 (pure, 8 names: the seven gates and the `definition-of-ready` alias tested as its own key): the helper given `['health=green']` | returns the caller's field plus exactly the pinned stage field, nothing else (fails: helper does not exist). T1e (end to end, one per layer, 3 tests): `gateAdvance` with named fields and no stage; assert exit 0, the pinned stage at the story or feature, the named fields written, `acVerified` a number and `releaseReady` a boolean where named | as stated |
| AC2 | T2 (pure, 8 names): the helper given `[]` returns exactly the pinned stage field. T2e (end to end, 3): `gateAdvance` with `[]` | exit 0 and the stage written (fails today: exit 8 with the `advance` usage). T2m (1): a call with an empty gate name or artefact path still exits 8 and the message starts with `Usage: skills gate-advance` (passes today; guard) |
| AC3 | T3 (pure, 8 names including the alias): given each of `['stage=<short>']`, `['stage=<gate name>']` and `['stage=<gate name>','stage=<short>']`, and for the three feature-level gates also `['feature.stage=<short>']`, the helper returns the list unchanged (no field added, none repeated). T3e (end to end, 3): the end-to-end gates with a named `stage` keep exactly that stage, asserted on the record `advance()` writes it to (the story record for `stage`, the feature for `feature.stage`; at `discovery-approved` both are asserted, and the feature stage is asserted unmoved when only `stage` was named). AC3a, T3f (end to end, 4): `feature.stage=<value>` at `test-plan-complete`, `dor-signed-off`, `branch-complete` and `definition-of-done` (the `definition-of-ready` alias is covered by the pure T3 and by T4) (on states that meet each sequencing rule, because sequencing runs before the field check) | unchanged list; the named stage is the one stored; T3f exits 8 with "does not write" and the file byte-identical |
| AC4 | T4 (8 names; `gateAdvance` with a stage from another gate, on a state that meets each sequencing rule, since sequencing runs before the field check and the field check runs before validation, so no valid artefact is needed): `stage=<a stage from another gate>` | exit 8, stderr contains "does not write", the state file is byte-identical to before (passes today; guard) |
| AC5 | T5v (8 names, through `gateAdvance`): an artefact path that names a file that does not exist (not an empty path, which would stop at the argument check), no stage named, on a state that meets each sequencing rule so the call reaches validation | non-zero exit; the state file byte-identical (passes today; guard that the default is added after validation). T5s (5): for `test-plan-complete`, `dor-signed-off`, `definition-of-ready`, `branch-complete`, `definition-of-done`, a story that does not meet the sequencing rule and a valid artefact | exit 8 with "SEQUENCING FAIL"; the state file byte-identical |
| AC6 | T6 (1): a field outside a gate's allow-list (such as `madeUp=1`) with no stage | refused with nothing written, and the helper never adds any field other than the one stage (passes today for the refusal; the second half fails until the helper exists) |
| AC7 | T7 (1): the `discovery-approved` end-to-end run on a feature that has an existing story id and no other field | only `feature.stage` and `feature.updatedAt` changed by the default; the story record is byte-identical; no story record created for an unknown story id. The integrity script cannot be pointed at a temporary root (it has no exports and fixes its root), so its acceptance of the value is covered by T8 and by verification scenario 8 on a scratch clone |
| AC8 | T8 (1): read the integrity script's `VALID_FEATURE_STAGES` list and the visualiser's `STAGES` ids by extracting the arrays from the files at test time (CRLF normalised); assert every pinned value is in both | all seven pinned values found in both lists (fails until the table exists) |
| AC9 | No new test for the existing callers, apart from the one named update (the full list of files to run is in AC9 of the story and is found by searching `tests/` for `gateAdvance` and `gate-advance` and for `check-list.json`; the line-number citation tests are the ones most likely to fail if a line is inserted above 221): test T59 of `check-gac-s10c1b-cli-thresholds.js` (no-field call compared with the usage text of `advance`) is updated to compare with `advance` called with the defaulted fields and to keep asserting the state file is unchanged. Every existing test file found that way, `scripts/check-gate-list.js` and the integrity script are run one by one at verification (scenario 9 of the verification script) and in the normal `npm test` run. (registration is under AC11 below) | existing tests pass unchanged apart from that one assertion; the new file is run by `npm test` |
| AC11 | T9 (1): the new file's own registration, asserting `scripts/run-all-tests.js` finds `tests/check-gasb-s1-gate-advance-stage.js` by its file-name pattern; timing at the end of the file under 30 seconds | the file is run by `npm test` |
| AC10 | T10 (1): read `skills/definition-of-done/SKILL.md`; assert the state update section contains `gate-advance`, `definition-of-done`, `dated feature slug`, the word `stage`, `prStatus` and `releaseReady`. T10u (1): the gate-advance line printed by `node bin/skills` with no arguments (run in a child process) and the usage text that `gateAdvance` returns for a missing argument both mention that the gate's stage is written when none is named | phrases found (fail today: no `gate-advance` call in the section, no such usage text) |

Test count: T1 8, T1e 3, T2 8, T2e 3, T2m 1, T3 8, T3e 3, T3f 4, T4 8, T5v 8, T5s 5, T6 1, T7 1, T8 1, T9 1, T10 1, T10u 1. Counting every gate case as one test the total is 65. The state entry records 65 planned tests and 11 acceptance criteria (AC3a counts with AC3).

## Coverage gaps

None for the default scope. If the owner answers C2 (option B), C7 (option B) or C8 (option B) differently from the recommendation (see `reference/owner-confirmations.md`), AC2 or AC10 are rewritten, or tests are added, before the build.

## Test Data Strategy

**Source:** Synthetic, built by the test inside a temporary folder removed at the end. **PCI/sensitivity in scope:** No.

The minimal artefacts follow the shapes in `check-gav-s1-gate-advance-validation.js` (read at build time to copy the shape, never imported or frozen). Paths use forward slashes so the same test passes on Windows and Linux.

## NFR Tests

- Security: T4 and T5 cover that nothing is written on a refused call. The helper only returns values from a frozen table, and T6 asserts it adds no field outside it; one more assertion calls `advance` with a prototype field name and expects exit 8 to confirm the guard is still reached.
- Performance: the whole file is timed at its end and must finish in under 30 seconds (expected under 5).

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The end-to-end layer covers three of the seven gates | Seven sets of valid artefacts would make the file slow and fragile | The single call site and the pure helper cover all seven; the verification script reads the code and runs the real command on a scratch copy |
| The real operator command line (`node bin/skills gate-advance`) is not run in the unit file | `bin/skills` wires the journey sync outside test mode | The verification script runs it by hand on a copy of the state file |
| The skill text check in AC10 is a phrase check | A prose rewrite could pass the phrases and still mislead | The verification script has a human read of the section |
| The existing tests keep their own fixtures | They are not edited by this story | Their pass is the AC9 guard |
