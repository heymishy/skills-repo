# AC Verification Script: Record each check's result in the repository when the command line passes a stage

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

When the command line passes a stage with `gate-advance`, it will now also save, on the story in `.github/pipeline-state.json`, which checks ran and their results, so the status page can show them later. A failed run still changes nothing. This script is about the state file only; no web page is involved.

**Before you start:**
1. Repository copy and Node; commands from the repository root; never the whole suite in a worktree (tests there run git commands).
2. The checks run with `node tests/check-gac-s17a-record-checks.js`; each line starts with PASS or FAIL and the total reads `35 passed, 0 failed`.
3. For the hands-on scenario use a throwaway copy of the repository folder, never your real state file.

**Reset between scenarios:** each test builds and removes its own temporary folder.

---

## Scenarios

### Scenario 1: The schema describes the record first

**Covers:** AC1

**Steps:**
1. Find T1 to T5.
2. Run `node scripts/check-pipeline-state-integrity.js`.

**Expected outcome:**
> T1 to T5 pass and the integrity script ends without error. A result of "passed" or an unknown property is rejected.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A passing gate records its checks

**Covers:** AC2, AC3, AC5

**Steps:**
1. Find T6 to T10 and T16 to T18.
2. In the throwaway copy, run `node bin/skills gate-advance <feature> <story> definition-complete <artefact> stage=definition` for an artefact that passes, then open the story's entry in `.github/pipeline-state.json`.

**Expected outcome:**
> The story has `gateChecks` with an entry named `definition-complete` holding the time, the rule version, your operating system user name, and each check by name with `pass` (a check that did not apply says `not-run`). The names and results equal what `node bin/skills validate` prints for the same artefact. The other fields are what the stage change alone would write.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A failed or refused run records nothing

**Covers:** AC4

**Steps:**
1. Find T11 to T15.
2. In the throwaway copy, run the same command with an artefact that fails.

**Expected outcome:**
> The same failure message and exit code as before this change, and the state file is byte for byte unchanged.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Running again, and a failed write

**Covers:** AC6, AC7

**Steps:**
1. Find T19 to T24.

**Expected outcome:**
> A second run replaces only that gate's entry; other gates, other stories and the feature's updated time are unchanged. If the save fails, the command ends with the line "Check results were not recorded: the state file could not be written." and the same exit code as the advance gave; the stage change itself is kept.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: Other commands, the claims and unsafe values

**Covers:** AC8, AC9, AC10

**Steps:**
1. Find T25 to T35.
2. Read the Limits section of the gates view source text and the check list note named in T27.

**Expected outcome:**
> `advance` and `validate` record nothing. The gates view's Limits text and the check list note now say a passing gate also records its checks, and the old sentence is gone. A long or odd actor name is cleaned and cut; story ids such as `__proto__` are refused.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The older tests still pass

**Covers:** AC4, AC9

**Steps:**
1. Run alone and read each total: the tests listed in the test plan under "Existing tests that must be run alone" (about 11 files), plus `node scripts/check-gate-list.js`.

**Expected outcome:**
> All end with 0 failed (the gac-s10c1b file takes over a minute alone before the speed-up; it is run alone). A failure is first compared with current master.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Sign-off

[ ] All scenarios pass  [ ] Failures logged in decisions.md
