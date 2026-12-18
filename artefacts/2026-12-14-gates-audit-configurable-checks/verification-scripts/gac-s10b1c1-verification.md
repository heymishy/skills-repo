# AC Verification Script: Refuse the move on, in the gate confirm and the stories route, when an organisation's rule file cannot be read or is malformed

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c1.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10b1c1-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story changes what happens when a person confirms a stage and their organisation's rule file cannot be read or is malformed: the move on to the next stage is refused with a clear message. The refusal reaches a person only through the board and the journey page, which are built by the next story (gac-s10b1c2). So in this story a person checks the exact wording and the exact refusal codes, using the automated checks and the printed messages.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The automated checks for this story run with `node tests/check-gac-s10b1c1-confirm-refusal.js`. The whole suite runs with `npm test`.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `68 passed, 0 failed`.
4. Pre-code sign-off: read the plan's tables (statuses, sentences) and confirm they say what you want a person to be told. Post-merge: run the command above.

**Reset between scenarios:** Nothing to reset. Each check builds its own data.

---

## Scenarios

### Scenario 1: A checked stage reads the rules once and hands them on

**Covers:** AC1

**Steps:**
1. Find the five lines starting `PASS: AC1` (discovery, benefit metric, definition, test plan, definition of ready).

**Expected outcome:**
> All five say PASS. The plan says: the rules are looked up exactly once for a confirmation, and the very same set of rules is given to the checks.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 2: Stages without rule checks are never held up

**Covers:** AC2

**Steps:**
1. Find the three AC2 lines (review, design, ideate).

**Expected outcome:**
> All say PASS: even when the rule file is unreadable, these stages are not refused and the file is not read.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 3: Each kind of failure is refused with the right code

**Covers:** AC3, AC4, AC5

**Steps:**
1. Compare the ten AC3 lines with this table.

| Failure | Code number |
|---------|-------------|
| File is malformed | 422 |
| Repository not visible to your sign-in | 502 |
| GitHub failed or refused | 502 |
| GitHub did not answer in time | 504 |
| A folder, link or submodule where the file should be | 422 |
| The journey belongs to another organisation | 404 |
| Platform not set up to read rule files; product not found; repository not on GitHub; database fault | 503 each |

2. Find the AC4 lines (two) and the AC5 lines (three).

**Expected outcome:**
> No row is 403. A refusal records no rule check results. Each refusal writes one log line naming its kind (rule file unreadable or malformed) and, for the other-organisation case, the reason `tenant-mismatch`; the log line contains no sign-in token, no file path and no text from the file.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 4: The message is honest, specific and recoverable

**Covers:** AC6, AC7, AC8, AC9

**Steps:**
1. Run `node tests/check-gac-s10b1c1-confirm-refusal.js` and find the ten AC8 lines.
2. Read the sentences in the plan (the table at AC8). For example, for a timeout the message reads: `Rule file governance/tenant-rules.json: GitHub did not answer in time. Confirm again in a minute. The stage is already recorded as complete and its artefact committed; this refusal stops the move on to the next stage.`
3. Check that no message mentions refreshing.

**Expected outcome:**
> Every message begins `Rule file governance/tenant-rules.json`, gives the reason (for a malformed file, for example `is malformed: not valid JSON.`), gives the sentence that tells the person what to do, and ends with the statement that the stage is already recorded as complete and its artefact committed and that only the move on is refused. The AC6 line that checks the statement is true says PASS. The AC9 line says PASS: the word "refresh" is not used, because the refresh button does not exist until gac-s10b2b.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 5: The refusal works in the real order of events

**Covers:** AC10, AC11

**Steps:**
1. Find the AC10 line (the stage was already recorded complete by the chat step, which is how production runs) and the AC11 line (it was not).

**Expected outcome:**
> Both say PASS: in both situations the move on is refused and no redirect to the next stage is sent.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 6: Posting stories cannot bypass a refused definition

**Covers:** AC12

**Steps:**
1. Find the seven AC12 lines.

**Expected outcome:**
> Malformed, unreadable and other-organisation cases return the same refusal as the confirm and review is not started. A valid file, no file, and a product with no repository proceed to review. A journey that never completed definition is not read.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 7: Work without a product is not stopped

**Covers:** AC13

**Steps:**
1. Find the two AC13 lines.

**Expected outcome:**
> Both say PASS: with no product attached, the platform's own values apply, the stage is not refused and posting stories proceeds.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 8: The check list still matches the code

**Covers:** AC14

**Steps:**
1. Run `node scripts/check-gate-list.js` and note the result.
2. Find the five AC14 lines in the test output.

**Expected outcome:**
> The command finishes with no errors and all five lines say PASS. The line with the deliberate line shift says PASS too, meaning the checker is proven able to notice a moved line. This check passes even before the code is written, so it only protects against a future mistake.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

### Scenario 9: Speed, secrets, plain text, audit

**Covers:** NFR performance, security, accessibility, audit

**Steps:**
1. Find the five NFR lines N1 to N5.

**Expected outcome:**
> A saved read adds under 50 milliseconds; no token, path or file text reaches any log line for any of the ten refusals; another organisation's journey reads nothing; each refusal message is plain text with no markup, in a sensible order; each refusal is logged exactly once.

**Result:** [ ] Pass  [ ] Fail
**Notes:** 

---

## What a person cannot check yet

You cannot see the refusal on the board or the journey page until gac-s10b1c2 is built; before then you see only the numbers and sentences above. You also cannot try a real GitHub outage from this story.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
