# AC Verification Script: Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c4a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds a settings block to the gates page. For the product being looked at it shows one table of seven settings (the two minimum counts and the five stage modes) with the platform's value beside the organisation's value, and says in words which of the two is in force. Under the table it lists what the organisation's rule file asked for that was rejected, the keys that were not recognised, the organisation's note, which rule file version (hash) was recorded with the last confirmed result and whether the file has changed since, and a line saying that continuous integration only reports on a pull request. A person checks it using the automated checks and the messages they print, and one manual look at the page at definition of ready (DoR).

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10c4a-gates-settings.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `46 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want, including the exact words quoted in them (the display words are proposed in review run 6 and are confirmed or amended by the owner at DoR). Post-merge: run the command and read the lines named in each scenario.
5. This story is released together with three others (gac-s10b2b1 the product selection and notices, gac-s10b2b2 the refresh time limit, and gac-s10c4b the states with no organisation column and the visual test). Do not judge the page in production until all four are in.

**What "in force" means here:** a row says `In force: your organisation` when the value the organisation actually ended up with differs from the platform's value, and `In force: platform` otherwise. The page cannot tell whether a file set a value that happens to equal the platform's, so such a row says `In force: platform`; a value the file asked for that was rejected also says `In force: platform` and is listed under `Rejected`.

**The platform values used below (checked 2026-12-19):** both minimum counts are 3; the stage modes are warn for discovery, benefit-metric, definition and test-plan, and block for definition-of-ready.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary data in memory and puts back anything it changes.

---

## Scenarios

### Scenario 1: One table, seven rows, three headings

**Covers:** AC1

**Steps:**
1. Find the lines for T1, T4, T26 and T27.

**Expected outcome:**
> All PASS. The table has the headings Setting, Platform and Your organisation and seven rows in this order: the acceptance criteria minimum, the Given/When/Then minimum, then the modes for discovery, benefit-metric, definition, test-plan and definition-of-ready. The platform value comes from the platform's own files, not from a number typed into the page. A row says `In force: your organisation` only when the organisation's effective value is different, and the settings block sits after the notices and the product selector and before the diagrams.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: The raised file and the warn file give the right rows

**Covers:** AC1b

**Steps:**
1. Find the lines for T2 and T3.

**Expected outcome:**
> Both PASS, and they match this table.

| File | Row | Platform | Organisation | Label |
|------|-----|----------|--------------|-------|
| raised (both minimums 4) | each minimum | 3 | 4 | In force: your organisation |
| raised | each of the five modes | unchanged | same as platform | In force: platform |
| dor-warn | discovery mode | warn | block | In force: your organisation |
| dor-warn | definition-of-ready mode | block | block | In force: platform |

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Rejections are listed in one exact line each

**Covers:** AC2, AC9

**Steps:**
1. Find the lines for T5 and T6.

**Expected outcome:**
> Both PASS. Under the heading `Rejected` the dor-warn file shows `modes.definition-of-ready: warn is weaker than the platform mode block`, and the file whose Given/When/Then minimum is above its criteria minimum shows `thresholds.givenWhenThenMinimum: 5 is above the acceptance criteria minimum of 4, so no story could meet it`, with the Given/When/Then row staying at the platform's 3 and saying `In force: platform`. With no rejection there is no `Rejected` heading.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Keys the platform does not recognise, with a limit

**Covers:** AC3, AC3b

**Steps:**
1. Find the lines for T7, T8, T9 and T35.

**Expected outcome:**
> All PASS. A file with the keys `foo`, `thresholds.foo` and `modes.deploy` lists those three under `Not recognised`. A file with 30 such keys of 200 characters shows 20 entries cut to 100 characters each (counting whole characters, so no emoji is split) and then the line `and 10 more not shown`; exactly 20 keys show no extra line, and 21 show `and 1 more not shown`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: The organisation's note is shown as plain text

**Covers:** AC4

**Steps:**
1. Find the lines for T10, T11 and T35.

**Expected outcome:**
> All PASS. Under the heading `Note from your organisation` a note of 500 characters that contains angle brackets, ampersands and quotation marks is shown as plain text: the text a reader sees is exactly the text in the file, and no markup from the note is active in the page. With no note there is no heading.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The recorded file version line

**Covers:** AC5, AC6, AC7

**Steps:**
1. Find the lines for T17, T18, T19, T31 and T33.

**Expected outcome:**
> All PASS, and they match this table.

| Situation | What the hash line says |
|-----------|-------------------------|
| An organisation that has never confirmed a stage | `No result recorded for this product yet`, and the settings still show |
| The last recorded hash equals the file now in force | `Last recorded hash: <hash>, recorded <the time as the date and time text, for example 2026-12-19T10:00:00.000Z>` |
| The last recorded hash differs | `The rule file changed since the last confirmation.` with both hashes, labelled `Last recorded hash` and `Hash now in force` |

> A file saved with Windows line endings gives the same hash as the same file with Unix line endings, so no false change is reported.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Old rows, absences and no false alarm during an outage

**Covers:** AC8, AC8b, AC8c

**Steps:**
1. Find the lines for T20, T21, T22 and T36.

**Expected outcome:**
> All PASS. A row recorded before rule files existed (no hash) reads `Last recorded hash: recorded before rule files existed` and is not compared. A recorded `none` (a confirmed absence of a file) with a file now in force shows `The rule file changed since the last confirmation.` with `Last recorded hash: none`. When the file cannot be read, or the repository is not connected, or the file is over 1 MB, the page shows the last recorded hash and time only, and never `The rule file changed since the last confirmation.` or `Hash now in force`, because nothing is known about the file now.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: A failure reading the recorded hash does not break the page

**Covers:** AC8d

**Steps:**
1. Find the lines for T23 and T32.

**Expected outcome:**
> Both PASS. When looking up the last recorded hash fails, the page still loads (status 200) with the settings table and the continuous integration note, and the hash line reads `The last recorded hash could not be read.` with no technical error text.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: A very high minimum is flagged

**Covers:** AC10

**Steps:**
1. Find the lines for T12 and T13.

**Expected outcome:**
> Both PASS. A file setting both minimums to 10 shows two separate notices, `Stories need 10 acceptance criteria to pass, and stories with fewer will fail` and `Stories need 10 Given/When/Then criteria to pass, and stories with fewer will fail`. Minimums of 4 or 9 show neither, and a file raising only the acceptance criteria minimum shows only the first.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: Each organisation sees only its own settings, once per page

**Covers:** AC11

**Steps:**
1. Find the lines for T28, T29 and N2.

**Expected outcome:**
> All PASS. Two organisations with different files each see only their own values, note and rejections; each page makes exactly one read of the rule file for the selected product, using the signed-in person's own sign-in; and a tenant named in the web address is ignored.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: A colleague's cached file is not shown to someone who cannot read it

**Covers:** AC12

**Steps:**
1. Find the line for T30.

**Expected outcome:**
> PASS. After one person reads the file (so it is remembered), a second person in the same organisation whose own access check fails sees the `Could not read` notice and none of the file's note, the organisation column, the rejections or `In force: your organisation`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 12: Text labels, hooks and no colour-only state

**Covers:** AC13

**Steps:**
1. Find the lines for T24 and N3.

**Expected outcome:**
> Both PASS. The headings `Platform` and `Your organisation` are real text in reading order; each row has its text labels `Platform:` and `Your organisation:` in the page itself (never drawn by the stylesheet), and the page carries the hooks the visual test uses (`data-gv="settings"`, one `data-gv-row` per setting, `data-gv-value="platform"` and `data-gv-value="organisation"`). Removing all colours and styles still leaves every state readable as text. This is a check of the markup, not a screen reader run.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 13: The continuous integration note appears once in every state

**Covers:** AC14

**Steps:**
1. Find the lines for T15, T25 and T34.

**Expected outcome:**
> All PASS. In every state (a readable file, no repository, unreadable, malformed, and a viewer with no product that has a connected repository) the page shows the sentence `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.` exactly once. A viewer with no product has no hash line and no rule file read is made for them.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 14: Manual review of the structure against the design system (owner step at DoR)

**Covers:** the markup and style structure of AC13 (design system, 768 pixel rule); this story has no criterion that only a browser can measure, the measured layout criteria are in gac-s10c4b

**Steps:**
1. Open `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md` and the new styles and markup of the settings block in `src/web-ui/modules/gates-settings.js`.
2. Confirm the table pattern and its stacked form at 768 pixels and below follow DESIGN.md's rule for tables, and that the stacked form keeps the text labels in the page and visually hidden above 768 pixels (not removed).
3. Optionally open the real page at a narrow width once gac-s10c4b's visual test exists, or read that test's results.

**Expected outcome:**
> The structure follows the design system's table and responsive rules; any deviation is recorded as a note at DoR. The measured layout (one row at 1024 pixels, stacked at 768 and below, no sideways scrolling at 320, 767, 768 and 1024) is gac-s10c4b's automated visual test, not this scenario.

**Result:** [ ] Pass  [ ] Fail
**Notes:** This is the platform owner's manual review named in the story. It is a manual step by nature, not a gap left open.

---

### Scenario 15: Colours, fixtures, check list, regression and structure

**Covers:** hygiene and regression (design tokens, fixtures, ADR-013, token field name), AC14 hygiene

**Steps:**
1. Run `node scripts/check-design-tokens.js src/web-ui/modules/gates-settings.js` and the same for `src/web-ui/routes/gates.js`; both must end with success (exit code 0).
2. Run `node scripts/check-gate-list.js` and read the last line.
3. Find the lines T37 to T42.

**Expected outcome:**
> Both colour checks pass and the check list command ends with `OK`. All lines say PASS: the six fixture files exist and read as expected (the two existing ones, `gac-s10a1-gwt-above-criteria.json` and `gac-s10c-tenant-rules-raised.json`, are checked as well as the four new ones, `gac-s10c4a-rules-dor-warn.json`, `gac-s10c4a-rules-unknown-keys.json`, `gac-s10c4a-rules-high.json` and `gac-s10c4a-rules-note.json`); the platform values the checks assume still match the platform files; the earlier gates page tests still pass; the settings module computes no rule and no hash of its own; and nothing in the web code reads the session token under the wrong field name.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 16: Speed and audit

**Covers:** NFR performance and audit

**Steps:**
1. Find the lines N1 and N4.

**Expected outcome:**
> Both PASS. A second view by the same person within 60 seconds adds no repository request and building the block takes well under 100 milliseconds; the hash shown is exactly the hash that was recorded with the result, unchanged.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

The states with no organisation column in their final wording, the platform fault notices wording and the measured layout at four widths are gac-s10c4b; the notices and the refresh control are gac-s10b2b1 and gac-s10b2b2. A real organisation repository and a real database are not reached by these checks; the earlier stories cover the adapters. A friendlier display of the recorded time is a later choice for the owner.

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
| Scenario 15 | | |
| Scenario 16 | | |

**Overall verdict:** [ ] All pass  [ ] Failures found
