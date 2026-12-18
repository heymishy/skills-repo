# AC Verification Script: Apply an organisation's stricter stage modes on the web

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c2-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story lets an organisation switch a stage from "warn" (a failing check shows a warning and the person carries on) to "block" (a failing check refuses the move on to the next stage), in its own rule file. It can never make a stage weaker than the platform's own setting, and definition of ready always blocks. A person checks it using the automated checks and the messages they print.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10c2-web-modes.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `53 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**What "refused" means here:** When a stage is set to block, the stage is already recorded as complete when the check runs. What is refused is the move on to the next stage, with the message `The stage is already recorded as complete; this refusal stops the move on to the next stage.`

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data.

---

## Scenarios

### Scenario 1: An organisation's block refuses the move on

**Covers:** AC1, AC2, AC13, AC14

**Steps:**
1. Find the lines for checks T1, T2, T5 and T44.

**Expected outcome:**
> All say PASS. For an organisation that set discovery to block, a failing discovery is refused with code 422 and the word `block`; the stage is still recorded as complete; the message includes the sentence above; and the mode shown in the refusal is the same mode saved with the results.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: One organisation's setting never reaches another

**Covers:** AC3

**Steps:**
1. Find the lines for T3 and T4.

**Expected outcome:**
> Both PASS. Of two organisations, only the one that set discovery to block is refused. The other still gets a warning ("This stage only warns, so you can continue") and carries on, whichever of the two confirms first.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Definition of ready can never be weakened

**Covers:** AC4

**Steps:**
1. Find the lines for T6 and T7.

**Expected outcome:**
> Both PASS. A file that sets definition of ready to warn is not obeyed: the platform's block applies, a failing definition of ready is still refused (422), and that refusal happens even when the stage's mode is made to look like warn, because definition of ready is refused by its own second check, not by the mode.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Only a stricter mode counts

**Covers:** AC5

**Steps:**
1. Find the lines for T8 to T13.

**Expected outcome:**
> All PASS, and they match this table.

| Platform mode | Organisation mode | Result |
|---------------|-------------------|--------|
| block | warn | block |
| warn | warn | warn |
| warn | block | block |

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A broken platform modes file blocks every stage

**Covers:** AC6

**Steps:**
1. Find the ten lines T14 to T23 (five stages, each with a missing modes file and with one bad value).

**Expected outcome:**
> All PASS. If the platform's own modes file is missing or has one invalid value, a failing check at any of the five stages is refused (422), is saved with mode `block`, and the refusal says `block`. For the four stages other than definition of ready the message starts by saying the modes file could not be used.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The modes file is read as before

**Covers:** AC7, AC11

**Steps:**
1. Find the lines T24 to T27 and T35 to T38.

**Expected outcome:**
> All PASS. The function that reads the modes file still returns the same three pieces of information as before. With no organisation file, each stage's mode is exactly what the platform modes file says, including a modes file with unusual values, and it changes when the file changes. T27 runs the existing web tests, which already pass before this story.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: What is recorded is what was done

**Covers:** AC8

**Steps:**
1. Find the lines T28, T29 and T30.

**Expected outcome:**
> All PASS. The mode saved with every result equals the mode the web acted on, for an organisation block (failing), for no organisation file, and for an organisation block when nothing failed.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The board shows the refusal

**Covers:** AC9

**Steps:**
1. Find the lines T31 and T32.

**Expected outcome:**
> Both PASS. Pressing Advance on the board for a blocked stage that fails gives a refusal, and the board's message begins `Advance failed: ` and carries the same recovery sentence, in the same form as for other refusals.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The command line is unaffected

**Covers:** AC10

**Steps:**
1. Find the lines T33 and T34.

**Expected outcome:**
> Both PASS (they already pass before the story is built). Whether an organisation's file says warn, block or nothing, the command line gives the same exit code and leaves the state file unchanged, because the command line has no warn mode.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: The check list stays true to the code

**Covers:** AC12

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines T39 to T43.

**Expected outcome:**
> The command ends with `OK` and a number of entries. All five lines say PASS, including the line with a deliberate one-line shift that proves the checker notices a moved line. T43 proves the written notes now mention the organisation's rule file as a way to set a stage to block; it does not pass before the code is written, the others do.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: One source for the modes, plus speed, tenant safety and audit

**Covers:** the rules in the architecture text, NFR performance, security, audit

**Steps:**
1. Find the lines T46 to T49 and N1, N2, N3.

**Expected outcome:**
> All PASS. There is one place the modes file is read, shared by the platform loader and by the older function; the older function is used only when no settings arrived; the "only warns" page is never shown for a blocked stage; a confirm does not re-read the modes file; one organisation's file never changes another's result and can never lower a mode; and for all five stages the saved mode equals the refusal.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

The gates view that shows platform and organisation modes side by side is gac-s10c4a. The command line has no warn or block mode, and continuous integration is advisory (gac-s10c3). The real organisation repository read is covered by the earlier stories.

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
| Scenario 11 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
