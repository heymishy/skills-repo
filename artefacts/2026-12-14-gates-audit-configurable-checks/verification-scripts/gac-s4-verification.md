# AC Verification Script: Run the rule checks in the web interface and record every result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s4.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s4-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The automated tests run with `npm test`.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: A passing stage is recorded

**Covers:** AC1

**Steps:**
1. Confirm a discovery stage whose artefact passes.

**Expected outcome:**
> The stage advances; the results store holds one row for each discovery check, all passing, with your name and the time.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: A failure only warns

**Covers:** AC2

**Steps:**
1. Confirm a discovery stage whose artefact fails one check.

**Expected outcome:**
> The stage advances and a warning names the failed check; the failure is recorded.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Definition of ready still blocks

**Covers:** AC3

**Steps:**
1. Confirm definition of ready with a failing artefact.

**Expected outcome:**
> It is refused exactly as before.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: A recording failure is admitted

**Covers:** AC4

**Steps:**
1. Break the results store and confirm a stage.

**Expected outcome:**
> You are told the result was not recorded; nothing claims the checks passed.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: Same answer both ways

**Covers:** AC5

**Steps:**
1. Run one artefact through the command line check and the web confirm.

**Expected outcome:**
> Each check has the same result in both.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: Checks after a failure

**Covers:** AC6

**Steps:**
1. Look at the saved rows of a failing run.

**Expected outcome:**
> Checks after the first failure say "not run", never "passed".

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 7: Verdicts unchanged

**Covers:** AC7

**Steps:**
1. Run the existing validator tests.

**Expected outcome:**
> They all pass.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 8: Real store in the server

**Covers:** AC8

**Steps:**
1. Confirm stages for two different journeys on a test server.

**Expected outcome:**
> Each journey shows only its own results.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
