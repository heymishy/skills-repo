# AC Verification Script: The pipeline state integrity script rejects a bad gateChecks record

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s22-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story teaches the repository's own state check to refuse a wrong record of which checks ran when a stage passed. Today a hand-written record with a result `passed`, an extra key, a text that is not a time or a very long list is let through. After the story the check fails with a line starting `FAIL [C30]` and names the story, never repeating the odd value.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root. Do not run the whole suite (`npm test`) in a worktree.
2. The checks for this story run with `node tests/check-gac-s22-state-integrity-gatechecks.js`. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `78 passed, 0 failed`.
3. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the commands and read the lines named in each scenario.

**Reset between scenarios:** nothing to reset. Every check builds its own temporary folder and removes it.

---

## Scenarios

### Scenario 1: Existing data is not hurt

**Covers:** AC1

**Steps:**
1. Run `node scripts/check-pipeline-state-integrity.js`.
2. Run `node tests/check-gac-s22-state-integrity-gatechecks.js` and read the lines for T1 to T7.

**Expected:** step 1 ends with a line like `1029 stories checked - 0 fail` and exit code 0 (the number of stories is higher over time). Every line for T1 to T7 starts PASS. No story is named in a `C30` line.

### Scenario 2: A wrong record is refused

**Covers:** AC2, AC3, AC4, AC5

**Steps:**
1. In the test output, read the lines for T8 to T64.
2. Make a copy of the repository's state file in a scratch folder (never edit the real one), change one story's `result` from `pass` to `passed`, and run the script from a copy placed beside it as the test does (or read test T26, which does exactly this).

**Expected:** every line for T8 to T64 starts PASS. The refused case prints `FAIL [C30]: <feature> / <story>: gateChecks ...` and exits 1; the same record on a story under an epic is refused too, and a neighbouring good story is not named.

### Scenario 3: The message never repeats the odd value

**Covers:** AC6

**Steps:** read the lines for T65 to T69.

**Expected:** all PASS. The line shows only the feature name, the story name and a fixed sentence; a very long or odd gate name appears cut to 40 characters with `?` for unusual characters.

### Scenario 4: It is a failure, not a warning

**Covers:** AC7

**Steps:** read the lines for T70 to T72.

**Expected:** all PASS. With only a bad record the check exits 1; with another problem as well, both are listed; without the record only the other problem remains.

### Scenario 5: The script and the schema agree

**Covers:** AC8

**Steps:**
1. Read the lines for T73 to T77.
2. Open the header comment of `scripts/check-pipeline-state-integrity.js` and find `C30`.

**Expected:** all PASS. The header describes `C30` and says rules C15 to C30 are failures. The script's own printed self-tests include C30 lines, all with a tick.

### Scenario 6: Nothing else was changed

**Covers:** AC9

**Steps:**
1. Read the line for T78.
2. Run each of these alone and read the final line: `node tests/check-gac-s17a-record-checks.js`, `node tests/check-bfl-s2-real-ci-failures.js`, `node tests/check-shr1-schema-harness.js`, `node tests/check-b3-boolean-coercion.js`, `node tests/check-wfe-s1-complete-feature-entries.js`, `node tests/check-gasb-s1-gate-advance-stage.js`, `node tests/check-pcr-s1-test-runner.js`, `node tests/check-tst-s1-baseline-triage.js`.
3. Run `git status` and `git diff --stat` on the branch (against its own start, not against another branch) and read the list of changed files.

**Expected:** T78 PASSes; each file in step 2 reports no failure (a failure in a file this story did not touch is first compared with a run on current master); the changed files are only `scripts/check-pipeline-state-integrity.js`, the new test file, the plan and the inner loop artefacts; the schema, `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-advance.js` and `.github/pipeline-state.json` are not in the list.

---

## Sign-off

[ ] Scenarios read and agreed before the build
[ ] Scenarios run after the merge, all as expected
