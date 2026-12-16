# AC Verification Script: List every gate and check in one language-neutral file

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s1.md`
**Technical test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s1-test-plan.md`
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

### Scenario 1: The check list catches a missing check

**Covers:** AC1

**Steps:**
1. Delete one gate from the list file, then run `node scripts/check-gate-list.js`.

**Expected outcome:**
> It fails and names the gate you deleted and the file it comes from. Put the line back.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: An entry says what it is

**Covers:** AC2

**Steps:**
1. Open the list and pick any entry.

**Expected outcome:**
> It says rule or model-judged, which stage, where it comes from and where it is enforced.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A gate with no place in the order

**Covers:** AC3

**Steps:**
1. Find the entry for Release.

**Expected outcome:**
> It is marked as having no proven position.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Hard blocks and code cover

**Covers:** AC4

**Steps:**
1. Look at the definition of ready entries.

**Expected outcome:**
> H1 to H9 and H8-ext say code checks them; the others say it does not.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A hand entry goes stale

**Covers:** AC5

**Steps:**
1. Change one word in a skill line that a hand entry quotes, then run the script.

**Expected outcome:**
> It fails and names that entry. Undo the change.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: Unread skills are admitted

**Covers:** AC6

**Steps:**
1. Run the script and read the summary.

**Expected outcome:**
> Any skill not read through is listed as "not yet audited" and the list is not called complete.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: CI enforcement

**Covers:** AC7

**Steps:**
1. Pick an entry that says CI enforces it.

**Expected outcome:**
> It names a workflow file that exists.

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

**Overall verdict:** [ ] All pass  [ ] Failures found

## Findings

| Scenario | Expected | Actual | Severity | Action |
|----------|----------|--------|----------|--------|
| | | | | |
