# AC Verification Script: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story marks one piece of work's state on the same two-loop picture as the gates view, lets you select a gate on it, and adds a link to the page from every stage screen of the work. It builds on the page of gac-s5a, which must be merged first.

**Before you start:**
1. Repository copy and Node; commands from the repository root; never the whole suite in a worktree.
2. The checks run with `node tests/check-gac-s5b-work-picture.js`; the total line reads `31 passed, 0 failed` or similar. The browser checks run with `npx playwright test tests/e2e/gac-s5b-work-picture.spec.js`.
3. For the browser scenarios, sign in on staging (or a local test-mode server) with a piece of work that has several confirmed stages.

**Reset between scenarios:** nothing to reset.

---

## Scenarios

### Scenario 1: The picture carries the same states as the list

**Covers:** AC1, AC2

**Steps:**
1. Find T1 to T6.
2. Open the work page at a wide window, then at a narrow one.

**Expected outcome:**
> Each stage on the wide picture and on the vertical track shows its state in words and in a shape that differs from every other state; a key lists every shape with its phrase. The ordered list is still below the picture and says the same thing. With the browser set to greyscale you can still tell the states apart.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Selecting a gate on the work page

**Covers:** AC3, AC4

**Steps:**
1. Find T7 to T11 and T9.
2. Select the definition of ready gate on the picture; then press Escape. Then open the address with a made-up gate id.

**Expected outcome:**
> The panel for the gate opens with this work's results for that stage under it. Escape closes it, focus returns to the gate and the address is the work page, not the plain gates page. A made-up gate id shows "Gate not found" and nothing selected.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: The plain gates view did not change

**Covers:** AC5

**Steps:**
1. Find T12 to T15.
2. Run `node tests/check-gac-s2-gates-view.js` and `node tests/check-gac-s3-gate-panel.js` and read the totals.
3. Open `/gates` and select a gate, then press Escape.

**Expected outcome:**
> The tests pass with 0 failed. `/gates` shows no status words or key, and Escape returns to `/gates`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: A link from every stage screen

**Covers:** AC6, AC7, AC8

**Steps:**
1. Find T16 to T24.
2. In the browser, open the stage review page, the stage view page and the live session page of one piece of work; then confirm a stage so that the page after confirming appears.

**Expected outcome:**
> Each of the four pages has a link "Status of this work" in the stage bar (the confirmation page has it beside Continue), reachable with the Tab key, and it opens the work page of that same piece of work. With a different piece of work the link goes to that one.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: The layout (owner's own 768 pixel review)

**Covers:** AC9

**Steps:**
1. Find E1 to E7 in the browser test output.
2. Owner's own manual check: open the work page and move the window width through 1100, 1099, 769, 768, 390.

**Expected outcome:**
> At 1100 and wider the wide picture shows; below, the vertical track. No sideways scrolling at 390. No state word is cut off.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The older tests and the registration

**Covers:** NFR, hygiene

**Steps:**
1. Find T25 to T31.
2. Run alone and read the totals: `node tests/check-gac-s4-web-check-results.js`, `node tests/check-gac-s5a-work-status.js`, `node tests/check-lpw-s2-capability-matrix.js`, and every test file that drives the stage review, stage view, notice or live session pages (list them with a search for `handleGetStageReview`, `handleGetJourneyStageView`, `handleGetGateNotice`).

**Expected outcome:**
> All pass with 0 failed; a failing file is first run on current master. The fixture hygiene scripts report no hand-made request objects.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Sign-off

[ ] All scenarios pass  [ ] Failures logged in decisions.md
