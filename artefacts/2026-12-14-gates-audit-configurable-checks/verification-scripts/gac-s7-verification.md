# AC Verification Script: Map every AI-judged check to a test case set or mark it uncovered

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s7.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s7-test-plan.md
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

### Scenario 1: Everything is accounted for

**Covers:** AC1

**Steps:**
1. Run `node scripts/check-eval-coverage.js`.

**Expected outcome:**
> Every AI-judged check is listed with its test cases or "uncovered".

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: A missing case file is caught

**Covers:** AC2

**Steps:**
1. Rename one corpus file the mapping cites and run it again.

**Expected outcome:**
> It fails naming the check and the file. Rename it back.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: The count

**Covers:** AC3

**Steps:**
1. Read the summary line.

**Expected outcome:**
> It gives covered, uncovered and neither, and says neither is zero.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: Cases that must fail

**Covers:** AC4

**Steps:**
1. Pick a covered check.

**Expected outcome:**
> Its cases include an input the check must fail; a check with only clean cases says "uncovered".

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

**Overall verdict:** [ ] All pass  [ ] Failures found
