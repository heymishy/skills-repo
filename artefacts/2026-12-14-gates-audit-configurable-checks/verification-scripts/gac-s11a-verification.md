# AC Verification Script: Check a proposed change to the organisation's rule file before opening a pull request

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

Before opening a pull request that changes the organisation's rule file, a person can paste the file they intend to propose into the gates view and see, in three columns, what the platform sets, what the proposal sets and what is in force today. The page says plainly that nothing has changed and that the proposal takes effect only after the pull request is merged and the rule file is refreshed. It writes nothing to the organisation's repository and saves nothing.

**Before you start:** a copy of the repository with the story built and Node installed; run only the files named here. Scenario 8 needs a staging or local server with a product connected to a throwaway repository and a signed-in person.

---

## Scenarios

### Scenario 1: A proposal that changes settings

**Covers:** AC1, AC6
**Steps:** Run `node tests/check-gac-s11a-rule-check.js` and read T1 to T7, T32 and T33.
**Expected outcome:** All PASS. Each changed setting shows the platform value, the proposed value and the value in force; the sentence that nothing has changed appears once; the file's hash matches the one the results record.

### Scenario 2: Below a floor, weaker than the platform, and a raise

**Covers:** AC2, AC3
**Steps:** Read T8 to T16.
**Expected outcome:** All PASS. A value below a floor and a mode weaker than the platform's are shown as rejected with the floor stated and the platform value applying; a warns-only mode proposed as blocking is shown as a raise for this organisation only.

### Scenario 3: Added checks and declared checks

**Covers:** AC4
**Steps:** Read T17 to T23.
**Expected outcome:** All PASS. Each valid added check is listed as it would be read; each rejected entry shows its setting, value and reason; version 2 is said to be needed; a version 1 file carrying those keys shows them as not recognised.

### Scenario 4: A file that would be refused, and a body that is too large

**Covers:** AC5
**Steps:** Read T24 to T31.
**Expected outcome:** All PASS. Not valid JSON, an empty file, a bad version, a duplicate key and a file over 10240 bytes each say they would be refused, with the reader's own reason; a post over 65536 bytes is answered 413 before anything is read.

### Scenario 5: Other organisations, signing in and the token

**Covers:** AC7
**Steps:** Read T34 to T40.
**Expected outcome:** All PASS. Another organisation's product is a plain 404; a missing or wrong token is refused; a person not signed in is sent to sign in; two organisations never see each other's values.

### Scenario 6: Hostile text, nothing saved

**Covers:** AC8
**Steps:** Read T41 to T46.
**Expected outcome:** All PASS. Markup and script text appear only as plain text; nothing is saved or logged; the page is marked not to be cached.

### Scenario 7: The form and the link

**Covers:** AC10
**Steps:** Read T47 to T51.
**Expected outcome:** All PASS. The settings block links to the form; the form has a labelled text area and says nothing is saved or sent to the repository.

### Scenario 8: Seen in the real page (post-merge, once) and at four widths

**Covers:** AC9 (cross check), AC1, AC5
**Steps:** Run `npx playwright test tests/e2e/gac-s11a-rule-check.spec.js` and read E1 to E5. Then, on the staging site, open the gates view for a product, follow `Check a proposed rule file`, paste a valid file that raises a minimum, read the result, then paste `{` and read it. Resize the window to 320, 767, 768 and 1024 pixels while the result with ten long rows is shown.
**Expected outcome:** The browser spec passes; the first paste shows the three columns and the sentence; the second says it would be refused; nothing overflows at any of the four widths. Nothing appears in the repository's pull requests or commits.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
