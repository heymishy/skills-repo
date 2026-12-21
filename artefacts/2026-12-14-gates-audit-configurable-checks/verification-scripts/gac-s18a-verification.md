# AC Verification Script: Read version 2 of an organisation's rule file

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story teaches the shared reader of an organisation's rule file (`governance/tenant-rules.json` in the organisation's own repository) to understand version 2 of the file: a list of checks the organisation adds, and a list of continuous integration (CI) jobs it declares. It shows nothing on a page and runs nothing; later stories use what it returns. Version 1 files must read exactly as before.

**Before you start:** have a copy of the repository with the story built, and Node installed. Commands run from the repository root. Run only the files named here; do not run the whole suite in a worktree. The new file prints one line per check starting PASS or FAIL and ends with a total.

**Reset between scenarios:** nothing to reset.

---

## Scenarios

### Scenario 1: Version 1 files read as they always did

**Covers:** AC1, AC3
**Steps:** Run `node tests/check-gac-s18a-read-v2.js` and `node tests/check-gac-s10a1-tenant-rules-function.js`. Find the lines for T1 to T6, T14 and T15.
**Expected outcome:** All say PASS. A version 1 file with settings gives the same settings and the same rejections as before; the only difference is two extra empty lists. A version 1 file that contains `addedChecks` or `ciChecks` says those keys are not recognised and acts on nothing.

### Scenario 2: Version 2 is accepted and other versions are refused

**Covers:** AC2
**Steps:** Find T7 to T13 in the output.
**Expected outcome:** All PASS. A file saying `"schemaVersion": 2` is read; 0, 3, `"2"`, true, null, 2.5 or a missing version are refused with the words `schemaVersion is missing or not 1 or 2` and no settings.

### Scenario 3: A good added check and a good declared job come back

**Covers:** AC4, AC6
**Steps:** Find T16 to T21 and T37 to T38.
**Expected outcome:** All PASS. Each entry comes back with exactly the fields in the story; a check with no mode is `warn`; a missing message or description is empty.

### Scenario 4: One bad entry is dropped alone, with a reason

**Covers:** AC5, AC6, AC7, AC8, AC9
**Steps:** Find T22 to T36, T39 to T60.
**Expected outcome:** All PASS. For every kind of fault (wrong shape, unknown key, name with a capital or a colon, a repeated name, a bad stage or type, text too long or with a control character, a workflow file outside `.github/workflows/`, an eleventh added check or a twenty-first declared job) only that entry is rejected, with its position, the value given and a fixed reason; every other entry and setting still applies. A file whose entries are all bad still gives the platform's own values, never weaker.

### Scenario 5: Nothing from the file is ever run

**Covers:** AC10, AC11
**Steps:** Find T61 to T69.
**Expected outcome:** All PASS: hostile text (markup, pattern symbols, enormous text, deep nesting, prototype keys) comes back as plain text or makes the file malformed, nothing is run, nothing global changes, and 100 reads of a full-size file average under 20 milliseconds.

### Scenario 6: The three existing test files still pass

**Covers:** AC1 (regression)
**Steps:** Run `node tests/check-gac-s10b1c1-confirm-refusal.js` and `node tests/check-gac-s10c1b-cli-thresholds.js` (these two can take a minute or two).
**Expected outcome:** Every line PASS. Only the expected wording of the version refusal changed, as listed in the test plan.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
