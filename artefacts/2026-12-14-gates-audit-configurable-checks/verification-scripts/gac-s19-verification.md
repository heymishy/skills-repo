# AC Verification Script: Show an organisation's own rule file text inside the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s19-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds one thing to the settings block of the gates view (the page at `/gates`): a closed section headed `Rule file text (governance/tenant-rules.json)` that shows, as plain text, the organisation's own rule file, with its schema version, its SHA-256 hash (a fingerprint of the text) and the time it was read. Only a signed-in person of the organisation whose own sign-in can read the repository sees it. Nobody else sees any of it.

**Before you start:**
1. Have a copy of the repository with the story built, and Node installed. Commands are run from the repository root.
2. The checks on the page text run with `node tests/check-gac-s19-rule-text.js`. Do not run the whole suite in a worktree; run only the files named here.
3. The layout checks run with Playwright: `npx playwright test tests/e2e/gac-s19-rule-text-view.spec.js`. They are not part of `npm test`. They have never run before the build, so the first run is the first time the layout is seen.
4. The Node file prints one line per check starting PASS or FAIL and ends with a total.
5. Pre-code sign-off: read the scenarios and confirm they describe what you want. Post-merge: run the commands and read the lines named. Scenario 8 is a person looking at the real page and needs a staging or local server with a product connected to a repository holding `governance/tenant-rules.json`.

**Reset between scenarios:** nothing to reset for the commands. For scenario 8, use a throwaway repository.

---

## Scenarios

### Scenario 1: The text appears, with its version and fingerprint

**Covers:** AC1, AC7

**Steps:**
1. Find the lines for T1 to T5, T25 and T26 in the Node output.

**Expected outcome:**
> All say PASS. For a valid file the settings block holds a closed section with the file's text as plain text, the lines `Schema version: 1`, `Hash (SHA-256 of this text): ...` and `Read at: ...`, once each. The text box can be reached with the Tab key and has a name that mentions the file. For a file saved with a byte order mark and Windows line endings, the hash shown is the fingerprint of the text as shown.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Markup in the file is shown as words and never runs

**Covers:** AC2

**Steps:**
1. Find T6, T7 and T8.

**Expected outcome:**
> All PASS. A file whose note holds `</pre><script>alert(1)</script>` shows exactly those characters on the page, in a valid file and in a faulty one. No script and no image element appears from the file's text.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: A faulty file still shows its text, so you can fix it

**Covers:** AC3

**Steps:**
1. Find T9 to T12.

**Expected outcome:**
> All PASS. A file that is not valid JSON, has a repeated key or the wrong `schemaVersion` shows its text and hash. There is no `Schema version:` line, and the reason is given once, in the notice above (the existing `Malformed:` notice), not repeated in this block.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: A file too large to show says so

**Covers:** AC4

**Steps:**
1. Find T13 to T16.

**Expected outcome:**
> All PASS. A file over 10240 bytes, or over 1 MB, shows no text, and a line reads `The file text is not shown: the file is over the 10 KB limit.` An empty file is shown as an empty box, not as "too large".

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: When there is nothing to show, nothing is shown

**Covers:** AC5

**Steps:**
1. Find T17 to T21.

**Expected outcome:**
> All PASS. With no file, no connected repository, an unreadable file, test mode, or a failing lookup, there is no text section and none of the file's words are anywhere on the page. A colleague's earlier read of the file does not let a person whose own sign-in cannot see the repository see the text (T20).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: One organisation never sees another's file

**Covers:** AC6

**Steps:**
1. Find T22, T23 and T24.

**Expected outcome:**
> All PASS. Asking for another organisation's product, or for a product that does not exist, gives the identical `404 Not found`, so the page does not reveal that the other organisation has a file. Repeated 20 times with two organisations whose files differ, neither organisation's text or hash appears on the other's page. This is the platform owner's exposure measure: it must be zero.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Nothing leaks into records, logs or memory

**Covers:** AC8

**Steps:**
1. Find T28 to T32.

**Expected outcome:**
> All PASS. Every result has fourteen fields and the text is present only for a readable file or a faulty file within the size limit. A recorded check result, the console output and the ten second memory of unreadable results hold none of the file's words. The page still makes only one lookup and one read.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The layout holds on a phone (manual cross check; the automated spec is the classified test)

**Covers:** AC9

**Steps:**
1. Run `npx playwright test tests/e2e/gac-s19-rule-text-view.spec.js` and find E1 to E5 at widths 320, 767, 768 and 1024. All must pass.
2. Open `/gates` on a real or staging server for a product with a rule file. Make the window 360 pixels wide (a phone), open the section, and add a very long line to the file in the test repository if needed.
3. Look at the page.

**Expected outcome:**
> The spec passes at all four widths. In the window the text wraps or scrolls inside its own box; the page itself does not slide sideways; the section opens and closes with the keyboard (Tab to the heading, Enter).

**Result:** [ ] Pass  [ ] Fail
**Notes:**
