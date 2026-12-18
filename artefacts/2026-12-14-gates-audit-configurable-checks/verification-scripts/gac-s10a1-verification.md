# AC Verification Script: Read an organisation's rule file text against the platform floors with one pure function

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a1.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a1-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

This story is pure code: one function that turns the text of an organisation's rule file into the settings that apply, never below the platform's minimum. It has no screen, no menu and no file the user opens. A person can therefore check it in two ways only: read the plain-language descriptions below to confirm the described behaviour is right (before the code is written), and run the automated tests and read what they print (after it is built).

---

## Setup

**Before you start:**
1. Have a copy of the repository and Node installed. Every command is run from the repository root.
2. The whole test suite runs with `npm test`. The tests for this story alone run with `node tests/check-gac-s10a1-tenant-rules-function.js`.
3. Before the code is built the second command prints a failure and stops (the file or the code it needs does not exist yet). That is expected and is the starting point.

**What a pass looks like:** the command prints a tick next to each check, no cross, and ends without an error. Any cross, or an error message, is a fail.

**Reset between scenarios:** nothing to reset; the checks change no files.

---

## Scenarios

### Scenario 1: No rule file means the platform's own numbers

**Covers:** AC1

**Steps:**
1. Run `node tests/check-gac-s10a1-tenant-rules-function.js`.
2. Find the lines about "no file text".

**Expected outcome:**
> The lines show a tick. In plain words: when an organisation has no rule file, the answer is the platform's own settings (3 acceptance criteria, 3 Given/When/Then, definition of ready blocking, the other four stages only warning), the file's fingerprint is shown as `none`, and the answer carries one notice saying there was no file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A valid file changes only what it sets

**Covers:** AC2, AC5

**Steps:**
1. In the same output find the lines about a valid file and about values equal to the minimum, `1e1`, `4.0` and 20.

**Expected outcome:**
> Ticks. A file that raises the acceptance criteria minimum to 5 and sets discovery to block gives exactly those two changes and nothing else. A number equal to the platform minimum is accepted. The numbers `1e1` and `4.0` are accepted as 10 and 4. A note such as `Our rules` is passed through.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A weaker setting is refused, a stricter one kept

**Covers:** AC3, AC4, AC6, AC16

**Steps:**
1. Find the lines about "below the platform floor", "weaker", each bad value and "must be an object".

**Expected outcome:**
> Ticks. A number below the platform minimum (2 instead of 3) is refused and the platform's 3 applies, with the words "is below the platform floor of 3". Definition of ready set to `warn` is refused with "is weaker than the platform mode block". Each bad value is refused on its own with its own sentence: "must be a whole number" (for `"4"`, `true`, `null`, `4.5`), "must not be above 20" (for 21), "must be warn or block" (for `strict`), "the note must be text", "the note is over 500 characters", "the note contains a control character", and "must be an object" for a settings section that is a list or a word. A stricter setting in the same file still takes effect. If the criteria minimum is refused (2) and the Given/When/Then minimum is 4, the second is also refused with "is above the acceptance criteria minimum of 3, so no story could meet it".

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Settings the platform does not know are listed, not used

**Covers:** AC7

**Steps:**
1. Find the line about unknown keys.

**Expected outcome:**
> A tick. Extra names (`foo`, `thresholds.foo`, `modes.deploy`) change nothing and are listed as "not recognised".

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A broken file is refused, never replaced by platform values

**Covers:** AC8, AC12

**Steps:**
1. Find the lines about malformed files.

**Expected outcome:**
> Ticks for each kind: not valid JSON ("not valid JSON"), empty ("the file is empty"), not an object ("the file is not a JSON object"), version missing or not 1 ("schemaVersion is missing or not 1"), a forbidden name such as `__proto__`, `constructor` or `prototype` at any depth ("the file holds a forbidden key"), a repeated name at any depth ("the file holds a duplicate key"), and bytes that are not valid text ("the file is not valid UTF-8"). In each case no settings are returned at all, one notice gives the reason, the reason never repeats any name or value from the file, and the file's fingerprint is still shown.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: File size is counted in bytes, the same on every machine

**Covers:** AC9, AC10

**Steps:**
1. Find the lines about size.

**Expected outcome:**
> Ticks. A file of exactly 10240 bytes is accepted; 10241 bytes is refused with "the file is over 10240 bytes". A file that uses accented letters and is under 10240 characters but over 10240 bytes is refused. A file that is 10,200 bytes with Unix line endings is accepted in both Unix and Windows line-ending form.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: One fingerprint however the file was saved

**Covers:** AC11

**Steps:**
1. Find the lines about the fingerprint (hash).

**Expected outcome:**
> Ticks. The same content saved with Unix line endings, with Windows line endings, or with a byte order mark at the start gives the same result and the same fingerprint, equal to a fingerprint worked out separately inside the test.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The Given/When/Then conflict, from a real file

**Covers:** AC13

**Steps:**
1. Open `tests/fixtures/gac-s10a1-gwt-above-criteria.json` and read it: it should say acceptance criteria minimum 4 and Given/When/Then minimum 5.
2. Find the line about it in the test output.

**Expected outcome:**
> A tick. Only the Given/When/Then setting is refused, with "is above the acceptance criteria minimum of 4, so no story could meet it", the platform's 3 applies for it, and the criteria minimum 4 is kept.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Same input, same answer, and nothing outside the function

**Covers:** AC14, AC15

**Steps:**
1. Find the lines about "same inputs" and about the module touching no file, network or clock.
2. Optionally open `src/enforcement/tenant-rules.js` and look at its first lines.

**Expected outcome:**
> Ticks. Running the function twice gives the same answer. The module asks for only one outside part, `crypto`, and does not read files, use the network or read the clock.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: Speed, safety and fingerprints (non-functional checks)

**Covers:** the story's non-functional requirements

**Steps:**
1. Find the last four checks in the output.

**Expected outcome:**
> Ticks: a 10240-byte file is read in under 50 milliseconds; nothing from a file is executed or printed; a fingerprint is always returned except when there is no text at all.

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
| Scenario 9 | | |
| Scenario 10 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
