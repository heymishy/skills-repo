# AC Verification Script: Make runAndRecord refuse to run when a checked stage is given no rules

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s21.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s21-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes one internal safety rule real. When the web confirm step saves the results of a stage's rule checks, it must always be told which organisation rules were in force. If a programmer ever calls the saving step without that information, it now refuses at once instead of quietly saving rows that look like rows from before rule files existed. Nothing a person does in the web interface changes: every real path already passes the rules, which is proved here.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s21-run-and-record-requires-rules.js`. Do not run the whole suite (`npm test`) in a worktree.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `48 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the commands and read the lines named in each scenario.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data in memory.

---

## Scenarios

### Scenario 1: A checked stage with no rules is refused

**Covers:** AC1, AC2, AC3, AC4

**Steps:**
1. Find the lines for T1 to T14.

**Expected outcome:**
> All say PASS. For each of the five stages that have rule checks (discovery, benefit metric, definition, test plan, definition of ready), saving results without rules fails with exactly the message `runAndRecord needs rules for a checked stage: pass the resolved rules object from resolveTenantRules.`; so does passing something that is not a rules object (nothing, `null`, a word, a number, true, a list). The checks are never run and nothing is saved.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: The refusal cannot be hidden by the test setting or by a missing store, and leaks nothing

**Covers:** AC5, AC6, AC7

**Steps:**
1. Find the lines for T15, T16 and T17.

**Expected outcome:**
> All PASS. With no results store wired, in the test setting and in the production setting, the call still fails with the same message (not "Adapter not wired", and no "saving check results failed" log line). The message never contains a path, tenant, name or token given to the call.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Stages with no rule checks are untouched

**Covers:** AC8, AC14

**Steps:**
1. Find the lines for T18 to T21 and T40.

**Expected outcome:**
> All PASS. A stage that has no rule checks (ideate, design, review, or an unknown name) still finishes quietly with nothing run and nothing saved, with or without rules, and confirming such a stage through the web handler still redirects to the next stage.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Every real path still works

**Covers:** AC9, AC10, AC11, AC12, AC13, AC20

**Steps:**
1. Find the lines for T22 to T26, T27 to T39 and T48.

**Expected outcome:**
> All PASS, and they passed before the change too (they are guards). Confirming each of the five checked stages in the test setting, for a journey with no product, a product with no repository, a readable rule file and no rule file, still redirects and saves rows saying which state applied. A rule file that cannot be read, a malformed one and another organisation's product are refused exactly as before and save nothing. The board's Advance button still advances. An empty rules object is still accepted (the choice recorded as owner item E2).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: What happens if a fault ever hands the handler no rules, and the audit property

**Covers:** AC15, AC16, AC19

**Steps:**
1. Find the lines for T41, T42, T43 and T47.

**Expected outcome:**
> All PASS. If the rules lookup were replaced by one that answers nothing, the confirm handler fails loudly (nothing saved, nothing written to the response) rather than saving a row; with the lookup restored it completes. The older row-building function still accepts no rules (kept for its direct callers). After calling every checked stage with and without rules, no saved row has an empty rule file state or empty settings.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The older tests and the check list still pass

**Covers:** AC17, AC18

**Steps:**
1. Find the lines for T44, T45 and T46.
2. Run each of these on its own and read the final total line: `node tests/check-gac-s4-web-check-results.js`, `node tests/check-gac-s10b1c1-confirm-refusal.js`, `node tests/check-gac-s10b1c2-relay-wiring.js`, `node tests/check-gac-s10b2a-rule-columns.js`, `node tests/check-gac-s10c1a-web-thresholds.js`, `node tests/check-gac-s10c2-web-modes.js`, `node tests/check-gac-s1-check-list.js`, and `node scripts/check-gate-list.js`.
3. Run every other test file that contains `gate-confirm` or `handlePostGateConfirm` (list them with a search) the same way; if one fails, run it on current master before blaming this change.

**Expected outcome:**
> T44 to T46 PASS and every run ends with `0 failed` (or `OK` for the gate list). The only older test that changed is the one `H1` call in the gac-s4 file, which gained one argument.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Sign-off

[ ] All scenarios pass  [ ] Failures logged in decisions.md
