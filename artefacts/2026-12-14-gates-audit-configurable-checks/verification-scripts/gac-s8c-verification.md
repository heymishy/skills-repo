# AC Verification Script: Run the first real refresh, once, with the platform owner's approval of the cost

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8c.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8c-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. This script is run by the platform owner only, after gac-s8a and gac-s8b are merged. It spends real money. An agent never runs step 4.
2. Have the model key in your secrets store; do not paste it anywhere else.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: Check the prices

**Covers:** AC1

**Steps:**
1. Open the provider's public price page and compare each model in `governance/eval-refresh-config.json` (input and output price per million tokens).
2. If any differs, correct the file by pull request first.

**Expected outcome:**
> The prices in the file match the page, and the `verified` date is today's.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: See the estimate

**Covers:** AC1

**Steps:**
1. Run `node scripts/refresh-evaluations.js` with no flag.
2. Copy the estimate (runs, tokens, cost, price date) into `decisions.md` with the words in which you approve it or a ceiling.

**Expected outcome:**
> An entry exists with the estimate and your approval, dated before the run.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Choose what is run

**Covers:** AC1

**Steps:**
1. Read the not-run list: say whether you accept running only what can run unattended (question O3).

**Expected outcome:**
> Your answer is in the same entry.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: Run it once

**Covers:** AC2

**Steps:**
1. With the key set for this command only, run `node scripts/refresh-evaluations.js --run`.
2. If it stops, run it again with `--resume <refreshId>`.

**Expected outcome:**
> A summary prints the total cost and elapsed time and the not-run list; result lines are appended to `governance/eval-results.jsonl`; output files exist under `workspace/experiments/eval-refresh-<id>/`.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: Check and commit

**Covers:** AC3

**Steps:**
1. Run `node scripts/check-eval-results.js` with the master baseline.
2. Commit the new lines and the output folder on a branch and open a pull request.
3. Confirm the key appears in none of the new files (search for the first 6 characters).

**Expected outcome:**
> The check passes, the key is nowhere, and the pull request is ready for review.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: Record the figures

**Covers:** AC3

**Steps:**
1. At definition of done write: refresh id, date, checks with a result and not run, true cost against the estimate and against "about $15 to $20", elapsed time, any failed run.

**Expected outcome:**
> The definition of done holds all of those figures.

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
