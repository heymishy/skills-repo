# AC (Acceptance Criterion) Verification Script: List what was not found, and never draw a guess

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s2-list-what-was-not-found-never-guess.md`
**Technical test plan:** `artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s2-list-what-was-not-found-never-guess-test-plan.md`
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

1. Open a Claude Code session in a project with a feature ready for the design step.
2. Pick a screen you know well, so you can tell what is really in it.

**Reset between scenarios:** start the design step again.

---

## Scenarios

### Scenario 1: Invented things are listed

**Covers:** AC1, AC2

**Steps:** 1. Run the step on your screen. 2. Ask for something the screen cannot do today, such as an export button. 3. Choose that option and say you want to approve it.

**Expected outcome:**
> Before it records anything, it lists what is in the mock-up but not in your code, and the export button is marked as needing its own story.

**Result:** [ ] Pass  [ ] Fail

### Scenario 2: Too little to go on

**Covers:** AC3, AC6

**Steps:** 1. Ask for a mock-up with only "a screen for the admin people". 2. Read the reply. 3. Give the purpose, the main information shown and the main action.

**Expected outcome:**
> The first reply says what is missing and asks for it, with no options and no picture. After your answer, options appear. Broken looks like: a generic dashboard drawn from the one line.

**Result:** [ ] Pass  [ ] Fail

### Scenario 3: Made-up sample data is marked

**Covers:** AC4

**Steps:** 1. In the mock-up from scenario 1, look at the example rows and names. 2. Compare with the list.

**Expected outcome:**
> The examples look like your own data in shape, and anything made up is listed as sample.

**Result:** [ ] Pass  [ ] Fail

### Scenario 4: The list is kept

**Covers:** AC5

**Steps:** 1. Approve. 2. Open the approval record in the feature folder.

**Expected outcome:**
> The list is there. If nothing was invented, the record says "none" rather than leaving the section out.

**Result:** [ ] Pass  [ ] Fail

---

## Summary

| Scenario | Result | Notes |
|----------|--------|-------|
| 1 to 4 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found

## Findings

| Scenario | Expected | Actual | Severity | Action |
|----------|----------|--------|----------|--------|
| | | | | |
