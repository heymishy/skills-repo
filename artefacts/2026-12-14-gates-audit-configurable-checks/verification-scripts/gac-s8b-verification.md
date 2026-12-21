# AC Verification Script: Connect the refresh to a real model through a command, tested without any model or key

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

**Before you start:**
1. Have a copy of the repository on the merged branch and Node installed. Commands are run from the repository root with NODE_PATH set to the repository's node_modules folder.
2. No model key is needed. Do NOT run the command with `--run` in this script: that spends money and is gac-s8c.

**Reset between scenarios:** Undo any file change you made.

---

## Scenarios

### Scenario 1: The automated tests

**Covers:** AC1 to AC10

**Steps:**
1. Run `node tests/check-gac-s8b-model-runner.js`.

**Expected outcome:**
> Every test passes and none makes a network request.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: The default is the estimate

**Covers:** AC5

**Steps:**
1. Run `node scripts/refresh-evaluations.js` with no flag and no key set.

**Expected outcome:**
> An estimate is printed (runs, tokens, cost, price date, the word estimate) and the exit code is 0; the store did not change.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: A missing key stops the real run

**Covers:** AC4

**Steps:**
1. With `ANTHROPIC_API_KEY` unset, run `node scripts/refresh-evaluations.js --run`.

**Expected outcome:**
> It stops at once, names `ANTHROPIC_API_KEY` and the secrets store, and exits 1. Nothing was sent anywhere (it cannot be: no key).

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: What can and cannot be run unattended

**Covers:** AC2

**Steps:**
1. Read the classification the plan output prints for the real mapping.

**Expected outcome:**
> Every case that cannot be run has a reason in plain words. Note how many of the 23 covered rubric checks can get a result; fewer than 23 is expected.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: The web process is untouched

**Covers:** AC9

**Steps:**
1. Search `src/web-ui` for `eval-refresh`, `eval-model-runner`, `eval-prompts`.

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
