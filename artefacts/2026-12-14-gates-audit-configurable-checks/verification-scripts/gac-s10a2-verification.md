# AC Verification Script: Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a2.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a2-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

This story is code and data files only: the platform's minimum numbers move into a file, the checks can be told an organisation's higher numbers, and nothing that passes or fails today may change. There is no screen. A person can read the descriptions below to confirm the behaviour is right (before the code is written) and can run commands and read what they print (after it is built).

---

## Setup

**Before you start:**
1. Have a copy of the repository and Node installed. Every command is run from the repository root.
2. The whole test suite runs with `npm test`. This story's own tests run with `node tests/check-gac-s10a2-platform-floors-and-validator-settings.js`.
3. Before the code is built that command prints a failure (the code it needs does not exist yet). That is the expected starting point.

**What a pass looks like:** a tick next to every check, no cross, no error message at the end.

**Reset between scenarios:** nothing to reset, except in Scenario 2 where you undo the one temporary file change you make.

---

## Scenarios

### Scenario 1: The platform minimums live in a file

**Covers:** AC1 (shipped data), AC14

**Steps:**
1. Open `governance/platform-floors.json`. 
2. Open `governance/check-modes.json`.
3. Run `node scripts/check-gate-list.js` and read the last line.

**Expected outcome:**
> The first file shows a number 3 for the acceptance criteria minimum and a number 3 for the Given/When/Then minimum. The second shows definition of ready as `block` and the other four stages as `warn`. The last line of the third command starts with `[check-gate-list] OK`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A damaged floors or modes file can only make things stricter

**Covers:** AC1, AC2, AC3, AC18

**Steps:**
1. Run `node tests/check-gac-s10a2-platform-floors-and-validator-settings.js` and find the lines about the floors file and the modes file being missing, empty, damaged, a list, or holding a bad value.
2. Optional hands-on check: make a copy of `governance/platform-floors.json` somewhere safe, then replace its content with the single word `broken`, run the command in step 1 again (it uses its own temporary files and should not be affected), then put the original file back.

**Expected outcome:**
> Ticks. With a bad floors file the minimums fall back to 3 and 3 and a notice says the floors file could not be read; an organisation that asks for 4 still gets 4. With a bad modes file every stage blocks (even stages that the file said only warn) and a notice says the modes file could not be read. Changing the modes file twice in one run gives the answer for the second file, not the first.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Nothing changes when no organisation numbers are given

**Covers:** AC4, AC10, AC11

**Steps:**
1. Find the lines about "no settings", the other gates, and the three messages.

**Expected outcome:**
> Ticks. A story with 3 acceptance criteria, all in Given/When/Then form, passes the definition check and the readiness check exactly as today. The three failure messages read exactly: `DEFINITION_COMPLETE FAIL: minimum 3 ACs required, found 2`, `H2 FAIL: minimum 3 ACs required, found 2`, and `H2 FAIL: fewer than 3 ACs in Given/When/Then format (found 2)`. Giving the organisation's numbers to the checks for discovery, benefit metric, test plan, definition of done and branch complete changes nothing.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: An organisation's higher numbers are applied

**Covers:** AC5, AC6, AC7, AC8, AC9

**Steps:**
1. Find the lines about settings of 4 and 4, the alternative gate name `dor-signed-off`, and invalid values.

**Expected outcome:**
> Ticks. With numbers of 4 and 4, a story with 3 criteria fails with `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3` in the definition check and `H2 FAIL: minimum 4 ACs required, found 3` in the readiness check; a story with 4 criteria of which only 3 are in Given/When/Then form fails with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`. The alternative name `dor-signed-off` gives the same answer as `definition-of-ready`. A number that is missing, not a number, or a piece of text such as "4" is replaced by the platform minimum (3, or 5 when the floors file says 5).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A readiness file without a story reference cannot hide from a raised minimum

**Covers:** AC17

**Steps:**
1. Find the lines about a readiness file with no story reference.

**Expected outcome:**
> Ticks. With organisation numbers above the platform's, the check fails with: `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`. With numbers at the platform minimum, or none, it is skipped as it is today.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The platform's own files are read, not the files of the checkout being judged

**Covers:** AC15, AC16

**Steps:**
1. Find the lines about a tenant folder with no `governance` folder, and about a folder whose own modes file says definition of ready only warns, and the stage list lines.

**Expected outcome:**
> Ticks. The platform's numbers and the platform's `block` for definition of ready apply whatever the judged folder contains. The list of stages in the platform file equals the list the web interface uses.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: The check list and the existing tests still agree

**Covers:** AC12

**Steps:**
1. Run `node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js`.

**Expected outcome:**
> Both commands finish without a cross or an error. The first prints a line starting `[check-gate-list] OK`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: No existing story's pass or fail has changed

**Covers:** AC13

**Steps:**
1. Find the lines about the frozen fixture in the test output.
2. Optional: open `tests/fixtures/gac-s10a-old-verdicts.json` and look at the first entry. It should list a readiness file, a story file, two fingerprints and the answers given before this change.

**Expected outcome:**
> Ticks. Every readiness file in the repository that was checked before this change gets exactly the same answer now. The test reports at least 40 files compared and at least 5 of them that failed check H2. If fewer are found, the test fails rather than skipping.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Speed, strictness and the changed rule version

**Covers:** the story's non-functional requirements

**Steps:**
1. Find the last three checks in the output.

**Expected outcome:**
> Ticks: reading the platform files adds under 5 milliseconds to a check; no damaged platform file ever gives a number below 3 or a `warn`; and the rule version recorded for results is different from the one stored in the fixture (so a reader can tell results recorded before and after this change apart).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Summary

| Scenario | Result | Notes |
|----------|--------|-------|
| Scenario 1 | | |
| Scenario 2 | | |
| Scenario 3 | | |
| Scenario 4 | | |
| Scenario 5 | | |
| Scenario 6 | | |
| Scenario 7 | | |
| Scenario 8 | | |
| Scenario 9 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
