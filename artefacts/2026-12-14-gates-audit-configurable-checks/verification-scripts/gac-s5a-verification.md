# AC Verification Script: Open the status page of one piece of work and read what was checked at each stage

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds one page, `/gates/work/<journey id>`, that lists every stage of the gates picture for one piece of work you ran in the web interface and says, for each, whether it passed and which checks ran. Before sign-off, read the scenarios and confirm they describe what you want to see. After the merge, run them.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands run from the repository root. Do not run the whole suite (`npm test`) in a worktree.
2. The checks run with `node tests/check-gac-s5a-work-status.js`; each line starts with PASS or FAIL and the file ends with a total such as `42 passed, 0 failed`.
3. For the browser scenarios, sign in to the web interface on staging (or a local server in test mode) and have one piece of work that has confirmed discovery, benefit metric and definition, ideally one with a warning from a failed check.

**Reset between scenarios:** nothing to reset; the page only reads.

---

## Scenarios

### Scenario 1: Every stage, one state phrase each

**Covers:** AC1

**Steps:**
1. Find the lines for T1 to T5 in the test output.
2. In the browser, open the page for your piece of work.

**Expected outcome:**
> The tests pass. The page names the piece of work and lists 13 stages in the order of the gates picture. Each stage has exactly one of: Current, Passed, Passed with failed checks (warns only), Blocked, Passed, checks not recorded, Confirmed, no code check at this stage, Still to come, Not part of the web journey. The stage you are working on reads Current; when the work is complete none does.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Passed stages show their checks and the rule file in force

**Covers:** AC2

**Steps:**
1. Find T6 to T12.
2. Open a stage that passed after the recording started.

**Expected outcome:**
> Each check shows its name, pass or fail or not run, warns only or blocking, the time, who confirmed it, the rule version and the rule file in force (its state and the first 12 characters of its hash, or the words "recorded before rule files existed"). Where a stage was run twice only the newest result of each check shows. A check that did not run is never described as passed.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A warning, a block and a stage with nothing recorded

**Covers:** AC3, AC4, AC5

**Steps:**
1. Find T13 to T19.
2. Look at a stage with a failed check in warns-only mode, a definition of ready that failed, and a stage confirmed before recording began.

**Expected outcome:**
> The warns-only stage reads "Passed with failed checks (warns only)" and lists the failure. The failed definition of ready reads "Blocked". The old stage reads "Passed, checks not recorded" and lists no check. No stage with a failed check reads plain "Passed".

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Review and the later stages

**Covers:** AC6

**Steps:**
1. Find T20 to T23.
2. Look at Review and at Branch and plan to Measure and learn.

**Expected outcome:**
> Review reads "Confirmed, no code check at this stage" and never "Passed". The later stages read "Not part of the web journey" and list nothing.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: Another organisation sees nothing

**Covers:** AC7

**Steps:**
1. Find T24 to T30.
2. If you have two test accounts in different organisations, open the first account's page address while signed in as the second, and then an address with a made-up id.

**Expected outcome:**
> Both give the same plain "Not found" with status 404. Nothing about the piece of work appears, and in the tests the results store was not read before the refusal.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The results cannot be read

**Covers:** AC8

**Steps:**
1. Find T31 and T32.

**Expected outcome:**
> The page still loads, one alert says the recorded results could not be read, completed stages read "Results could not be read" and no check is listed. The text of the underlying error is not on the page.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Markup in names, and the page-view event

**Covers:** AC9, AC10

**Steps:**
1. Find T33 to T36.

**Expected outcome:**
> Markup in a slug, story id, actor, check name or hash appears as plain text and long values are cut. One page-view event is captured for an opened page and none for a refused one.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The layout at 390, 768, 769 and wide screens

**Covers:** AC11

**Steps:**
1. Run `npx playwright test tests/e2e/gac-s5a-work-status.spec.js` and read that E1 to E6 pass.
2. Owner's own check (the manual 768 pixel structural review): open the page in a browser, narrow the window to 390 pixels, then 768, then 769, then wide.

**Expected outcome:**
> The spec passes. By eye there is no sideways scrolling at any width, no state phrase is cut off and the stages stay in order.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The older tests and the layout test registration

**Covers:** NFR, hygiene

**Steps:**
1. Find T37 to T42.
2. Run each of these alone and read the total: `node tests/check-gac-s2-gates-view.js`, `node tests/check-gac-s3-gate-panel.js`, `node tests/check-gac-s4-web-check-results.js`, `node tests/check-gac-s10c4a-gates-settings.js`, `node tests/check-gac-s10c4b-gates-states.js`, `node tests/check-lpw-s2-capability-matrix.js`.

**Expected outcome:**
> All pass with 0 failed. The new browser spec appears once in the capability matrix.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Sign-off

[ ] All scenarios pass  [ ] Failures logged in decisions.md
