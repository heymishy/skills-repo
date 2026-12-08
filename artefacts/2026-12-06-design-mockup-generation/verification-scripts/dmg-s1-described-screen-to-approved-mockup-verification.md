# AC (Acceptance Criterion) Verification Script: Take a described screen to an approved mock-up

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s1-described-screen-to-approved-mockup.md`
**Technical test plan:** `artefacts/2026-12-06-design-mockup-generation/test-plans/dmg-s1-described-screen-to-approved-mockup-test-plan.md`
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

1. Open a Claude Code session in a project that has a feature with an approved discovery and benefit metrics, and at least one screen in its code.
2. Ask it to run the design step for that screen, and answer its questions as yourself.
3. After the build, `npm test` should pass.

**Reset between scenarios:** none needed; one run covers scenarios 1 and 4 to 9.

---

## Scenarios

### Scenario 1: It reads and states the goal before drawing

**Covers:** AC1, AC4

**Steps:** 1. Name a screen. 2. Read what appears before any picture or option.

**Expected outcome:**
> It says what it read (discovery, benefit metrics, decisions, earlier work on the screen) and states what the options will be judged against. A research report follows with good practice for this kind of screen, problems with the current screen, and sources. The research finishes and reports; it does not keep going.

**Result:** [ ] Pass  [ ] Fail

### Scenario 2: The options are not the old screen repainted

**Covers:** AC2

**Steps:** 1. Compare the options with the current screen.

**Expected outcome:**
> The same information and actions are present, and at least one option arranges them differently. Broken looks like: every option is the current layout with new colours.

**Result:** [ ] Pass  [ ] Fail

### Scenario 3: A screen that does not exist yet

**Covers:** AC3

**Steps:** 1. Describe a new screen with no code. 2. Answer its questions.

**Expected outcome:**
> It says no code was available and still produces options.

**Result:** [ ] Pass  [ ] Fail

### Scenario 4: Options you can tell apart

**Covers:** AC5, AC9

**Steps:** 1. Read the options. 2. Answer the question it asks before you choose.

**Expected outcome:**
> Two or three options, each saying what it is best for, what it gives up and what practice it rests on, one recommended, using the project's design system if there is one. Before you choose, it asks whether you can tell them apart and say what each gives up.

**Result:** [ ] Pass  [ ] Fail

### Scenario 5: The chosen mock-up file

**Covers:** AC6

**Steps:** 1. Choose an option. 2. Open the file at the printed path in Chrome. 3. Using only the keyboard, switch between full, half and phone width. 4. Find the main, empty, error and mobile states.

**Expected outcome:**
> The file is in the feature's `reference` folder, opens with no internet connection, all four states can be seen, the three widths work by keyboard and text is readable against its background.

**Result:** [ ] Pass  [ ] Fail

### Scenario 6: Asking for a change

**Covers:** AC7

**Steps:** 1. Ask for one change in plain words.

**Expected outcome:**
> A new file path is printed, the change is there, and the earlier file is still there unchanged.

**Result:** [ ] Pass  [ ] Fail

### Scenario 7: Approving

**Covers:** AC8

**Steps:** 1. Approve. 2. Open the feature folder.

**Expected outcome:**
> The approved version, the research, each option not chosen as its own file, your name, the date, your answer about the options and whether you wrote the discovery are all there.

**Result:** [ ] Pass  [ ] Fail

### Scenario 8: No web UI needed

**Covers:** AC10

**Steps:** 1. Confirm scenarios 1 to 7 were done without opening the web application.

**Expected outcome:**
> Everything completed in the agent session.

**Result:** [ ] Pass  [ ] Fail

### Scenario 9: The file calls nobody

**Covers:** AC11

**Steps:** 1. Open the saved file in Chrome with the developer tools Network tab open. 2. Reload.

**Expected outcome:**
> The only item listed is the file itself.

**Result:** [ ] Pass  [ ] Fail

---

### Scenario 10: The web UI stands aside

**Covers:** AC12

**Steps:** 1. After the change reaches staging, run the design stage for a feature in the web UI.

**Expected outcome:**
> It says the mock-up step is not available there yet and draws no mock-up. The rest of the design stage works as it did before.

**Result:** [ ] Pass  [ ] Fail

---

## Summary

| Scenario | Result | Notes |
|----------|--------|-------|
| 1 to 9 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found

## Findings

| Scenario | Expected | Actual | Severity | Action |
|----------|----------|--------|----------|--------|
| | | | | |
