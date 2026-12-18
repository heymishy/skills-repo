# AC Verification Script: Apply an organisation's raised thresholds to the definition checks on the web

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes an organisation's own rule file change what the web decides. An organisation can write "we need 4 acceptance criteria, not 3" in its rule file, and the web must then record a failure and refuse to move on when a story has only 3. A person checks this using the automated checks and the messages they print.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10c1a-web-thresholds.js`. The whole suite runs with `npm test`. This is the command the repository itself uses for its tests.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `55 passed, 0 failed`.
4. Pre-code sign-off: read the descriptions below and the test plan's tables, and confirm they say what you want the web to do. Post-merge: run the command and read the lines named in each scenario.

**The two example stories used throughout:** Story A has 3 acceptance criteria and all 3 are written as Given, When, Then. Story B has 4 acceptance criteria and only 3 of them are written as Given, When, Then. The organisation's example rule file asks for at least 4 criteria and at least 4 in Given, When, Then form.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data and removes it.

---

## Scenarios

### Scenario 1: A raised number fails the definition stage

**Covers:** AC1, AC7

**Steps:**
1. Run the command and find the lines for checks T1 and T2.

**Expected outcome:**
> Both say PASS. They show that for Story A (3 criteria) the check called `ac-count` is recorded as failed with exactly the text `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`, and that a one-story definition file with 3 criteria fails the same way, naming 4.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A raised number fails definition of ready, in the record and in the refusal

**Covers:** AC2, AC3, AC4, AC12

**Steps:**
1. Find the lines for checks T3, T4 and T5, then T24 to T27.

**Expected outcome:**
> All say PASS. Story A is recorded as failing check H2 with `H2 FAIL: minimum 4 ACs required, found 3`. Story B is recorded as failing H2 with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`. Story B is also refused (code 422) and the person is not moved on to the next stage. The refusal, as a page and as data, repeats that text and adds the sentence `Set by your organisation's rule file; the platform minimum is 3.`

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: The same story passes when the organisation has no file

**Covers:** AC4 (proof the refusal is caused by the raised number)

**Steps:**
1. Find the line for check T6.

**Expected outcome:**
> PASS. Story B with no organisation file is allowed to move on, so the refusal in Scenario 2 really comes from the organisation's number and not from something else.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Both places that judge use the same settings

**Covers:** AC5, AC9

**Steps:**
1. Find the line for check T7 and the four lines for T16 to T19.

**Expected outcome:**
> All PASS. The record and the refusal are handed the very same settings, looked up once. Afterwards the settings are marked as applied to a verdict, whether the check passed or failed, and not marked before that.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A definition file holding several stories

**Covers:** AC6, AC7

**Steps:**
1. Find the lines for checks T8 and T2.

**Expected outcome:**
> Both PASS. A single definition file holding two stories of three criteria each passes (6 is at least 4); a file holding one story of three criteria fails. This shows a known limit: on the web the definition stage counts criteria across the whole file, so a raised number rarely stops a multi-story file there. The number is enforced per story at definition of ready. The owner is asked to confirm this is acceptable.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The explanatory sentence appears only when it should

**Covers:** AC8, AC12

**Steps:**
1. Find the lines for T9 to T15 and T28 to T30.

**Expected outcome:**
> All PASS. The sentence `Set by your organisation's rule file; the platform minimum is 3.` appears when the number found is at the platform minimum but below the organisation's number. The number in the sentence follows the platform's own minimum (a test with a platform minimum of 5 says 5). It does not appear when the organisation has no file, when the count was below the platform minimum anyway, or when the failure is about something else, such as a blank Out of Scope section.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Readiness files with no story header

**Covers:** AC13, AC14, AC15, AC16

**Steps:**
1. Find the lines for T31 to T37.

**Expected outcome:**
> All PASS. When the organisation has raised a number and the readiness file has no "Story reference" line, check H2 is recorded as failed with `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`, the move on is refused (422), and exactly one event named `org_thresholds_not_applied` is logged with the stage, the story and the reason `no story reference header`. With no organisation file, or a file that raises nothing, the stage passes as today and no event is logged.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: Nothing changes for an organisation with no file

**Covers:** AC10

**Steps:**
1. Find the lines for T20 to T23.

**Expected outcome:**
> All PASS. About 570 real readiness files and stories from this repository give exactly the same pass or fail result and the same message as they did before the change, on the recorded checks (every one) and on the refusal (a sample of 20 that includes the ones that fail H2). If the run reports fewer than 40 matching files or fewer than 5 failing ones, the check fails rather than being skipped.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The check list stays true to the code

**Covers:** AC11

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines for T47 to T51 in the test output.

**Expected outcome:**
> The command ends with `OK` and a number of entries. The five lines say PASS, including the line with a deliberate one-line shift that proves the checker notices a moved line. T51 proves the written notes in the list now mention the organisation's rule file. Lines T47, T48 and T50 already pass before the code is written; T51 does not.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: Other stages are unaffected, plus speed, safety, announcement and audit

**Covers:** the "which gates" rule, NFR performance, security, accessibility, audit

**Steps:**
1. Find the lines for T38 to T46 and the four NFR lines N1 to N4.

**Expected outcome:**
> All PASS. The right number goes to the right check (a rule file asking for 5 criteria and 4 in Given, When, Then form fails a 4-criteria story on the count). Discovery, benefit metric and test plan give identical results with and without the raised file. Handling the settings adds under 100 milliseconds. Text that comes from a file is shown safely (a header such as `<b>x</b>` appears as plain text), the file's own note is never shown here, the warning keeps its alert role with the sentence inside it, and the settings used are exactly the ones looked up.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

The saved record of which settings were applied, with the file's fingerprint, arrives with gac-s10b2a. The board's pop-up warning does not carry the organisation sentence (see the story edit note in the test plan). Real GitHub files are covered by other stories.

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
| Scenario 9 | | |
| Scenario 10 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
