# AC Verification Script: Select a gate to see what it tests and where its rule lives

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md`
**Technical test plan:** `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md`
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

### Scenario 1: Read about a gate

**Covers:** AC1

**Steps:**
1. Click any gate.

**Expected outcome:**
> A panel shows what it tests, the standard setting, how reliable it is or "not measured", and the rule file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Share a link

**Covers:** AC2

**Steps:**
1. Copy the address with a gate open and open it in a new tab.

**Expected outcome:**
> The same gate is already open.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A link to nothing

**Covers:** AC3

**Steps:**
1. Change the gate name in the address to nonsense.

**Expected outcome:**
> The diagram loads, nothing is selected, and it says the gate was not found.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Close with the keyboard

**Covers:** AC4

**Steps:**
1. With a panel open, press Escape.

**Expected outcome:**
> The panel closes and you are back on the gate.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: Old evidence

**Covers:** AC5

**Steps:**
1. Open the review gate.

**Expected outcome:**
> The result says it is old, with the model and date.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: From a gate result

**Covers:** AC6

**Steps:**
1. Cause a definition of ready failure, then click the link in the message.

**Expected outcome:**
> The diagram opens on the definition of ready gate.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Read the rule

**Covers:** AC7

**Steps:**
1. As someone without access to the repository, open the rule file from a gate.

**Expected outcome:**
> The text of the rule appears in the page.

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
