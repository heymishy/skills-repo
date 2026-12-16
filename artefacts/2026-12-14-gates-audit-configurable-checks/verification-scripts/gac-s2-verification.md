# AC Verification Script: Draw the outer and inner loop diagram from the check list

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md`
**Technical test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md`
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Open the platform (staging after merge) and sign in.
2. The automated tests run with `npm test` and `npm run test:e2e`.

**Reset between scenarios:** Reload the page.

---

## Scenarios

### Scenario 1: Open the diagram

**Covers:** AC1

**Steps:**
1. Sign in and click the gates entry in the main menu.

**Expected outcome:**
> A large outer loop with a smaller inner loop. Every gate says "Rule" or "AI verdict" and the two have different shapes.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Only real requirements are solid

**Covers:** AC2

**Steps:**
1. Look at the lines between stages.

**Expected outcome:**
> Most are dashed. Solid lines appear only where the system refuses to continue without the earlier step.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: On a phone

**Covers:** AC3

**Steps:**
1. Narrow the window until it is phone width, or open it on a phone.

**Expected outcome:**
> The loops become a top-to-bottom track. You never scroll sideways.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Keyboard and screen reader

**Covers:** AC4

**Steps:**
1. Put the mouse aside and press Tab repeatedly; then listen with a screen reader.

**Expected outcome:**
> You reach the gates in the order work happens, and can hear the stages as a numbered list.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: Page view is counted

**Covers:** AC5

**Steps:**
1. Open the view once and look at the analytics for today.

**Expected outcome:**
> One view is recorded.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A crowded stage

**Covers:** AC6

**Steps:**
1. Find a stage with more than 8 checks and open it.

**Expected outcome:**
> It shows a number first, then every check by name, then the number again when closed.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Steps with no gate

**Covers:** AC7

**Steps:**
1. Find Release and Verify.

**Expected outcome:**
> They are plain boxes saying there is no gate.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: Who viewed

**Covers:** AC8

**Steps:**
1. Have a second person open the view.

**Expected outcome:**
> The analytics show two different people.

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

## Findings

| Scenario | Expected | Actual | Severity | Action |
|----------|----------|--------|----------|--------|
| | | | | |
