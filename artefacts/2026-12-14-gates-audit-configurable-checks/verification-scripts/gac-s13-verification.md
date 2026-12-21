# AC Verification Script: Declare an organisation's CI checks and show them in the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s13-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

An organisation lists, in its version 2 rule file, the jobs its own continuous integration (CI) runs. This story shows them in the gates view, in a block `Declared by your organisation`, each marked `declared`, with a line `Declared guard: <name>` under the stage it guards. The platform does not run or check them. Nothing about the diagram drawing changes.

**Before you start:** a copy of the repository with the story built and Node installed; run only the files named here. The browser checks run with `npx playwright test tests/e2e/gac-s13-declared-ci.spec.js` (not part of `npm test`; the first run is the first time this layout is seen). Scenario 7 needs a staging or local server with a product connected to a throwaway repository.

---

## Scenarios

### Scenario 1: Declared checks are listed and labelled

**Covers:** AC1, AC10
**Steps:** Run `node tests/check-gac-s13-declared-ci.js`; read T1 to T6 and T33 to T35.
**Expected outcome:** All PASS. Each row has the name, workflow file, job and the word `declared`; the statement says the platform did not run or check them; nothing says passed, failed or verified.

### Scenario 2: Nothing declared

**Covers:** AC2
**Steps:** Read T7 to T10.
**Expected outcome:** All PASS: `No continuous integration checks are declared.`

### Scenario 3: A guarded stage shows the declaration

**Covers:** AC3
**Steps:** Read T11 to T15.
**Expected outcome:** All PASS. A check with a stage shows under that stage as `Declared guard: <name>`; one without a stage is only in the block; the diagram has no new line.

### Scenario 4: Bad entries and other states

**Covers:** AC4, AC5
**Steps:** Read T16 to T24.
**Expected outcome:** All PASS. Bad entries are listed with their reason and the rest applies; states with no usable file show no declared block.

### Scenario 5: Hostile text, two organisations, platform parts unchanged

**Covers:** AC6, AC7, AC8
**Steps:** Read T25 to T32. Run `node tests/check-gac-s2-gates-view.js` and `node tests/check-gac-s10c4b-gates-states.js`.
**Expected outcome:** All PASS. Text is shown as plain text; each organisation sees only its own; the diagram, the check list and other stage lines are identical with and without declared checks.

### Scenario 6: Layout at four widths

**Covers:** AC9
**Steps:** Run the browser spec.
**Expected outcome:** E1 to E5 PASS at 320, 767, 768 and 1024 pixels.

### Scenario 7: Seen in the real page (post-merge, once; the owner's 768 pixel review)

**Covers:** AC1, AC3, AC9
**Steps:** In a throwaway repository add a version 2 rule file declaring two jobs, one with `guards`; refresh in the gates view; look at it at about 1000 pixels wide and at 768 and narrower.
**Expected outcome:** The block and the guard line appear; every row says `declared`; the layout is a table at 768 and wider and stacked below; nothing overflows. Remove the file afterwards.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
