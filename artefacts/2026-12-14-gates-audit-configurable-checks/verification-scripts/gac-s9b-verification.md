# AC Verification Script: Let a person label a sample of judged outputs, and keep how often the judge agrees

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Have a copy of the repository on the merged branch and Node installed. Commands are run from the repository root with NODE_PATH set to the repository's node_modules folder.
2. Scenarios 4 and 5 need a real refresh (gac-s8c). Before that, use a made-up store as the test plan does.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: The automated tests

**Covers:** AC1 to AC8

**Steps:**
1. Run `node tests/check-gac-s9b-judge-labels.js`.

**Expected outcome:**
> Every test passes in under 10 seconds.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: Drawing a sample

**Covers:** AC1

**Steps:**
1. Run `node scripts/judge-labels.js sample --refresh <id> --seed 7` twice.

**Expected outcome:**
> Both give the same 30 items from at least 5 skills; a refresh with too few judged runs is refused with the shortfall.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Labelling is blind

**Covers:** AC2

**Steps:**
1. Run `node scripts/judge-labels.js label --sample <id> --labeller "<your name>"`.
2. Label three items.

**Expected outcome:**
> You see only the skill, the case and the output; no judge verdict or score appears; each answer is in `governance/judge-labels.jsonl` before the next item.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: A real session

**Covers:** AC2, AC4

**Steps:**
1. Label all 30 items, then run `agreement --sample <id>`.

**Expected outcome:**
> One agreement record appears with the share of times the judge agreed with you, the sample size, skills, your name and the date. (Manual: this is a person at a keyboard.)

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: An incomplete sample is refused

**Covers:** AC5

**Steps:**
1. Run `agreement` after labelling fewer than 30.

**Expected outcome:**
> It refuses and says how many are missing.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: No second label

**Covers:** AC6

**Steps:**
1. Try to label an item that already has a label.

**Expected outcome:**
> Refused; the first label stays.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
