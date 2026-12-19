# AC Verification Script: Show the gates view when there is no organisation column, when a platform file is faulty, and at four widths

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c4b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes the gates view say the right thing in the situations where there is no organisation column to show: the organisation has no rule file, no connected repository, a file that cannot be read or is faulty, or the test server with no reader. In those cases the page shows only the platform's own values, says so in words, and never shows an empty column or an "In force" label. It also shows a clear notice when the platform's own files are faulty, in every state, and it proves with an automated browser test that the settings block lays out properly at four window widths (320, 767, 768 and 1024 pixels).

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks on the page text run with `node tests/check-gac-s10c4b-gates-states.js`. The whole suite runs with `npm test`, the repository's own test command.
3. The layout checks run in a browser with Playwright using `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, through the repository's own Playwright command. They are not part of `npm test`. They were not run when this plan was written, so the layout scenarios below are the first time they are seen.
4. After the code is written the Node file prints one line per check starting PASS or FAIL and ends with a total. The Playwright run prints one line per test per width.
5. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the commands and read the lines named in each scenario.

**What "platform values" means here:** the platform's own settings: the two minimum numbers of acceptance criteria and Given/When/Then criteria, and the mode (`warn` or `block`) of each of five stages, as set in the platform's own files `governance/platform-floors.json` and `governance/check-modes.json`.

**Reset between scenarios:** Nothing to reset. The checks write their faulty files into a temporary folder, put the platform's own files back when they finish, and remove the temporary folder.

---

## Scenarios

### Scenario 1: No rule file, or no connected repository, shows the platform values only

**Covers:** AC1, AC1b

**Steps:**
1. Find the lines for T1, T2, T3 and T23 in the Node output.

**Expected outcome:**
> All say PASS. For a product with no rule file, and for a product with no connected repository, the page shows a table of seven rows (the two minimums, then the five stage modes) with only two headings, `Setting` and `Platform`. It says `These are the platform's own values.` and shows the notice for that state. There is no empty "Your organisation" column. For an organisation with no product that has a repository, the page shows the platform values and the `No repository:` notice, and no attempt is made to read a rule file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A file that cannot be read, or is faulty, says it is not in force

**Covers:** AC2, AC2b

**Steps:**
1. Find the lines for T4 to T8 and T23.

**Expected outcome:**
> All PASS. For a rule file that cannot be read and for one that is malformed, the page shows only the platform values and says `These are the platform's own values. Your organisation's file is not in force.` followed by the matching notice. It does not show the organisation's note, the list of rejected settings or any organisation value. When the lookup itself fails with an error, or returns something the page does not know, the page still loads normally (status 200) and shows the same words and the `Could not read` notice. Nothing from the error is printed on the page.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: No state with no organisation column says "In force: your organisation"

**Covers:** AC3

**Steps:**
1. Find the line for T9.

**Expected outcome:**
> PASS. None of the states above shows `In force: your organisation` (or any `In force:` label). The same check confirms that a normal usable file does show it, so the test is able to fail.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: A faulty platform floors file

**Covers:** AC4

**Steps:**
1. Find the lines for T10, T11 and H2.

**Expected outcome:**
> All PASS. When the platform's own floors file is not valid JSON, or holds a value below 3, the page shows exactly `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` once, as an alert block, and shows the last resort values 3 and 3. The words come from the platform module's own wording, checked by H2.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: A faulty platform modes file

**Covers:** AC5, AC5b

**Steps:**
1. Find the lines for T12, T13 and T14.

**Expected outcome:**
> All PASS. When the modes file is not valid JSON, or lacks a mode for one of the five stages, the page shows exactly `Platform fault: the platform's own modes file could not be read; every stage is block.` once, as an alert block. With no organisation file, every stage mode in the Platform column reads `block`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A faulty platform file is shown even when the organisation's file is fine

**Covers:** AC5c

**Steps:**
1. Find the lines for T15, T16 and T17.

**Expected outcome:**
> All PASS. With a readable valid organisation file and a faulty platform file, the page shows the alert block and the full table with the organisation column. In every state of the view the platform fault appears, and appears once.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Test mode shows the platform values and a plain line

**Covers:** AC6

**Steps:**
1. Find the lines for T18, T19 and T21.

**Expected outcome:**
> All PASS. In test mode with no rule file reader connected, the page shows the platform values and the line `Rule files are not read in test mode`. With a reader connected (a stand-in that serves a file) the same page shows the organisation column and not that line. No other state shows that line.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The raised file shows 4 and 4 beside the platform's 3 and 3

**Covers:** AC7

**Steps:**
1. Find the line for T20.

**Expected outcome:**
> PASS. With the raised example file (both minimums 4), the Your organisation column reads 4 and 4 and the Platform column reads 3 and 3 on the same page, and the two threshold rows say `In force: your organisation`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The shared lines stay in place

**Covers:** the hash line and continuous integration note in every state (rules outside the criteria)

**Steps:**
1. Find the line for T22.

**Expected outcome:**
> PASS. In every state with no organisation column the continuous integration note appears once. The "last recorded hash" line stays where a product exists. A false "The rule file changed since the last confirmation." notice never appears in these states.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: The browser test renders the page at four widths

**Covers:** AC8

**Steps:**
1. Run the Playwright spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`.
2. Find the lines for E1 and H5.

**Expected outcome:**
> Both PASS at all four widths (320, 767, 768 and 1024 pixels), for three pages each: the raised file with no notice, the raised file with a platform fault notice added, and a malformed file. The spec does not start a server and does not change the server or the Playwright configuration.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: Values sit side by side at 1024 and stack at 768 and below

**Covers:** AC9, AC10

**Steps:**
1. Find the lines for E2, E3 and E4.

**Expected outcome:**
> All PASS. At 1024 pixels the platform value and the organisation value of each setting sit on one row (their top edges within 2 pixels). At 768, 767 and 320 pixels the second value starts below the first and the left edges line up within 2 pixels. The control test shows the layout really does change between 767 and 768 pixels on one side and 1024 on the other.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 12: Nothing runs off the side or out of its box

**Covers:** AC11, AC12

**Steps:**
1. Find the lines for E5, E6, E7 and E8.

**Expected outcome:**
> All PASS. At 1024, 768 and 767 pixels the page does not scroll sideways. At 320 pixels the settings block's container and each notice block do not scroll sideways (the whole page at 320 is not checked: see the owner choices below). At all four widths no paragraph, list item, table cell, heading or box inside the settings block or the notice blocks is wider than its own container, including a 64 character unbroken hash and a 200 character unbroken word.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 13: A person looks at it (manual layout cross check)

**Covers:** AC9 to AC12, as a human cross check after merge (it does not replace the automated spec)

**Steps (post-merge, optional but recommended for the first release):**
1. Open the gates page with the browser window at about 1024 pixels wide, then narrow it to about 768, then to phone width (about 320).
2. Look at the settings block and at any notice above it.

**Expected outcome:**
> At about 1024 the platform and organisation values of each setting are side by side. At 768 and below each setting is a block with the platform value first and the organisation value below it, each with its words (`Platform:` and `Your organisation:`). No sideways scrollbar appears on the settings block or the notices at any width, and no text is cut off.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run
**Notes:**

---

### Scenario 14: Design tokens, platform loader restoration, other hygiene, security, accessibility and performance

**Covers:** the design system rule, the corrupt file restoration, NFRs

**Steps:**
1. Run `node scripts/check-design-tokens.js` on each changed file the build lists (at least `src/web-ui/routes/gates.js` and `src/web-ui/modules/gates-settings.js`) and read each exit code.
2. Run `node scripts/check-gate-list.js` and read the last line (a definition of ready check, not a criterion).
3. Find the lines H1, H3, H4, N1, N2 and N3.

**Expected outcome:**
> Every design token check exits 0 (no hard-coded colours or sizes). The gate list check ends with `OK`. All lines PASS. After the faulty file tests the platform's own values are back to the real ones with no notice. Text from a rule file or an error is shown as plain escaped text, the sign-in token never appears in a page, and each organisation sees only its own tenant. Notices are alert blocks with their words and no state depends on colour alone. The page makes one rule lookup and at most one hash lookup.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Choices the owner makes at definition of ready

Two choices from `reference/gac-s10-group2b-owner-confirmations.md` (item E4) affect how the layout scenarios are judged. The story and this script carry the recommended answers.

1. **At 320 pixels, only the settings block's container and the notice blocks are checked for sideways scrolling, not the whole page**, because the existing diagrams and legend were never tested at 320. Choosing the whole page at 320 means the story also fixes any overflow of those diagrams.
2. **Geometry checks (top edges within 2 pixels, left edges within 2 pixels, no overflow) are the automated visual test, not a screenshot comparison.** Choosing screenshots means a stored image per width.

AC9 to AC12 are layout-dependent and are verified by the named automated visual spec; a risk acceptance with a manual smoke script is the only other permitted route and is not chosen.

---

## What a person cannot check yet

The Playwright spec was not run when the plan was written. The product selector and the refresh control are not in the spec; their layout is the manual review at definition of ready. The page is rendered without the sidebar product list in the spec. The real organisation repository read is covered by the earlier stories. Editing the rule file and showing its own text are later stories.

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
| Scenario 12 | | |
| Scenario 13 | | |
| Scenario 14 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
