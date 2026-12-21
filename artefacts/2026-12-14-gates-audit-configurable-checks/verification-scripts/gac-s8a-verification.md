# AC Verification Script: Re-run the evaluations with a stand-in model and keep every result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Have a copy of the repository on the merged branch and Node installed. Commands are run from the repository root with NODE_PATH set to the repository's node_modules folder.
2. No model key is needed or used in any scenario.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: The automated tests

**Covers:** AC1 to AC10

**Steps:**
1. Run `node tests/check-gac-s8a-eval-refresh.js`.

**Expected outcome:**
> Every test passes in under 10 seconds.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: What a refresh would cost

**Covers:** AC5

**Steps:**
1. Run `node scripts/refresh-evaluations.js` with no flag (after gac-s8b) or call `estimateRefresh` as the plan says.
2. Read the figure.

**Expected outcome:**
> It shows the number of runs, the tokens, a cost and the word estimate; nothing in `governance/eval-results.jsonl` changed (`git status`).

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Which checks would be run

**Covers:** AC6

**Steps:**
1. Read the not-run list in the plan output.

**Expected outcome:**
> Covered rubric checks (23 today) are planned; uncovered checks and covered checks that are not judge dimensions are named as not run with a reason; none appears in both.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: The store check

**Covers:** AC7

**Steps:**
1. Run `node scripts/check-eval-results.js`.
2. Change one character of a line you add to the store by hand (not an existing line), and run it again, then undo it.

**Expected outcome:**
> It passes on the committed store and fails, naming the line, when a line is bad.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: No key anywhere

**Covers:** AC9

**Steps:**
1. Search the new files and the store for the word `sk-`.

**Expected outcome:**
> Nothing found.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
