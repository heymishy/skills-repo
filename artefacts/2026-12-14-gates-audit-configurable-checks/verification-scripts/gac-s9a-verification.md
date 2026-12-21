# AC Verification Script: Show each AI check's reliability on the gate panel, and whether people have checked the judge

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s9a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Have the web application running locally in test mode or use staging, signed in as a person of an organisation. Commands are run from the repository root.
2. Use made-up results (the unit tests' temporary folder) until gac-s8c has put real ones in the store.
3. Playwright was not run at planning time, so the browser checks are manual here as well as automated.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: The automated tests

**Covers:** AC1 to AC10

**Steps:**
1. Run `node tests/check-gac-s9a-gate-reliability.js`, then `node tests/check-gac-s3-gate-panel.js`.
2. Run the spec with `npx playwright test tests/e2e/gac-s9a-gate-reliability.spec.js`.

**Expected outcome:**
> All pass; report the Playwright result honestly, including a failure.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: A gate with no results

**Covers:** AC4

**Steps:**
1. Open `/gates?gate=definition-ai` with an empty store.

**Expected outcome:**
> The reliability reads `Not measured` exactly as before.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: A gate with a current result

**Covers:** AC1, AC3

**Steps:**
1. With a made-up current result for a definition criterion, open the same panel.

**Expected outcome:**
> The criterion shows detection rate with counts, pass mark, runs, model and date, and the gate reads `Measured`.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: Not checked against people

**Covers:** AC2

**Steps:**
1. Read the row.

**Expected outcome:**
> It says `not checked against people` and that the figure is the judge's own score. With an agreement record it shows the agreement, sample size and who labelled it.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: An old result

**Covers:** AC3

**Steps:**
1. Change the result date to 100 days ago, reload.

**Expected outcome:**
> The row reads `Old result, not current` and the gate reads `Uncovered`.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: Markup in the store

**Covers:** AC5

**Steps:**
1. Put `<b>x</b>` in a model name, reload.

**Expected outcome:**
> It appears as text, not bold.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 7: A phone sized window (manual cross check, not a substitute for the spec)

**Covers:** AC7, AC8

**Steps:**
1. Make the window 767 pixels wide, then 320, and open the panel.

**Expected outcome:**
> Each criterion is a stacked block, nothing needs sideways scrolling, a long model name wraps. This is also the owner's structural review against the 768 pixel rule of DESIGN.md.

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
