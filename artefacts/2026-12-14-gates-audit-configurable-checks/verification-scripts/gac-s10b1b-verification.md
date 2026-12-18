# AC Verification Script: Cache the organisation's rule file per organisation and repository, and let a person refresh it

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story has no screen. The refresh button is drawn by a later story (gac-s10b2b), so a person cannot press it yet. What a person can check is that the automated checks for this story exist, run, and report the behaviours below in plain terms. Before the code is written (pre-code sign-off) you are confirming that the described behaviour is the behaviour you want; after the code is merged you are confirming that the automated checks pass.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The automated tests for this story run with `node tests/check-gac-s10b1b-rule-cache.js`. The whole suite runs with `npm test`.
3. After the code is written, the test file prints one line per check starting with PASS or FAIL, and ends with a line such as `56 passed, 0 failed`.

**Reset between scenarios:** Nothing to reset. Each automated check starts from an empty cache.

---

## Scenarios

### Scenario 1: A rule file is read once and reused for five minutes

**Covers:** AC1, AC2

**Steps:**
1. Read the lines starting `PASS: AC1` and `PASS: AC2` in the test output (or, before the code exists, read the plan entries U1 to U3).
2. Confirm in your own words: the same person asking again within five minutes does not cause the file to be fetched again; asking again after five minutes does.

**Expected outcome:**
> Every AC1 and AC2 line says PASS. The plan states the two edges: just under five minutes (299999 milliseconds) is reused, just over (300001 milliseconds) is fetched again. Exactly five minutes is not tested because the story does not say which side it falls on.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: A failed read is never remembered; a malformed file is

**Covers:** AC3, AC4

**Steps:**
1. Read the AC3 and AC4 lines in the output.
2. Confirm: after a failed read (GitHub unreachable, the repository not visible, a timeout, a folder where the file should be) the next confirmation tries again; after a malformed file was read the same refusal is served for up to five minutes without fetching again.

**Expected outcome:**
> All AC3 and AC4 lines say PASS, including the line saying a failed read after expiry does not bring back the old copy.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Many people at once cause one read

**Covers:** AC5

**Steps:**
1. Read the AC5 line in the output.

**Expected outcome:**
> It says PASS and the plan entry U8 says: ten people confirming at the same moment on an empty cache cause the file to be read once, and each of the other nine then has their own access checked with their own sign-in.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: One organisation never sees another's file

**Covers:** AC6

**Steps:**
1. Read the three AC6 lines.

**Expected outcome:**
> All say PASS: two organisations using the same repository name each get their own file; names that run together into the same text (for example organisation `ab` with product `c-1` against organisation `a` with product `bc-1`) still get separate entries; a product whose repository is changed gets a fresh read.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: A colleague's access never hides your lack of it

**Covers:** AC7, AC8, AC9, AC16, AC17, AC18

**Steps:**
1. Read the lines for AC7 (three rows: repository not visible, GitHub failed, timeout), AC8, AC9, AC16, AC17 and AC18 (three rows: empty, null and missing login).
2. For AC7 check the rule: a person whose sign-in cannot read the repository is refused with the matching reason even though a colleague already loaded the file, and is shown none of the colleague's text, note or settings.
3. For AC8 and AC9 check: a person who passed the access check in the last 60 seconds is not checked again; a person who passed sees the organisation's note and settings.

**Expected outcome:**
> Every one of these lines says PASS. No test line shows the colleague's note text (`NOTE-CANARY-A` in the test data) in a refused person's result.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: Refreshing the file by hand (cannot be done by a person yet)

**Covers:** AC10, AC11, AC12, AC19, AC21

**Steps:**
1. Read the lines for AC10, AC11, AC12, AC19 and the nine AC21 rows.
2. Confirm: a refresh re-reads at once and replaces the saved copy; a second refresh inside 30 seconds reads nothing and answers `refresh=too-soon`; a failed refresh keeps the old copy and does not start the 30-second wait; each outcome is an automatic redirect to `/gates?product=<id>&refresh=<outcome>`.

**Expected outcome:**
> All lines say PASS. Note for the pre-code reader: there is no button yet (it arrives with gac-s10b2b), and the story's wording "the response says it was refreshed less than 30 seconds ago" is checked as the `refresh=too-soon` redirect, because the sentence itself is shown by the later story.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 7: Refresh is protected

**Covers:** AC13, AC14, AC15, AC20

**Steps:**
1. Read the lines for AC13 (three rows), AC14 (five rows), AC15 and AC20.

**Expected outcome:**
> All say PASS: a refresh without a valid security token is rejected and nothing is read; a product id that is not a proper identifier answers "not found" with no database lookup; a viewer is refused exactly as the stage confirmation refuses a viewer; another organisation's product answers "not found" after exactly one lookup limited to your own organisation, with no hint that the product exists.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 8: Speed, secrets and what is not tested

**Covers:** NFR performance, NFR security

**Steps:**
1. Read the three NFR lines (N1 to N3).
2. Read "Test Gaps and Risks" in the plan.

**Expected outcome:**
> N1 says a saved read with a valid access record adds under 50 milliseconds. N2 and N3 say no sign-in token appears in a saved entry key, result or log line and that two organisations with a person of the same name do not share an access record. The plan says plainly what is not tested: two server machines serving different versions for up to five minutes (this has never been run on a real two-machine deployment, so it is untested), and the refresh button.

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
