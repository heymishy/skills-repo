# AC Verification Script: Show the checks an organisation has added in the gates view, labelled as the organisation's and apart from the platform's

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18d-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

The settings block of the gates view gains a block, `Your organisation's checks`, listing the checks an organisation's version 2 rule file has added: each with the name the results record (`org-check:<name>`), its stage, what it looks for, its mode and message, and the words `organisation's check`. It sits apart from the platform's own gates and checks, which do not change. Entries the platform rejected are listed once, in this block, with the reason.

**Before you start:** a copy of the repository with the story built (after gac-s18c and gac-s11a) and Node installed; run only the files named here. Scenario 7 needs a staging or local server with a product connected to a throwaway repository.

---

## Scenarios

### Scenario 1: The list

**Covers:** AC1, AC2
**Steps:** Run `node tests/check-gac-s18d-org-checks-view.js` and read T1 to T12.
**Expected outcome:** All PASS. Each added check shows its id, stage, type in words, text, mode and message (`no message` when empty), labelled as the organisation's, with the hash of the file in force; a file with none says `Your organisation has added no checks.`

### Scenario 2: Only when the file is in force

**Covers:** AC3
**Steps:** Read T13 to T16.
**Expected outcome:** All PASS. With no file, no repository, an unreadable or malformed file, test mode or no answer, the block does not appear and the settings block's own wording is as it was.

### Scenario 3: Rejected entries, once

**Covers:** AC4
**Steps:** Read T17 to T22.
**Expected outcome:** All PASS. A rejected added check appears once, in this block, with its setting, value and reason, and the old list of rejected settings no longer repeats it but still lists every other rejected setting.

### Scenario 4: Hostile text and names that look like the platform's

**Covers:** AC5
**Steps:** Read T23 to T28.
**Expected outcome:** All PASS. Markup and control characters appear as plain text; a check named like a platform check is shown as `org-check:<name>` inside the organisation's block only.

### Scenario 5: Two organisations

**Covers:** AC6
**Steps:** Read T29 and T30.
**Expected outcome:** All PASS. Each organisation sees only its own checks.

### Scenario 6: The platform's parts do not change

**Covers:** AC8
**Steps:** Read T31 to T34.
**Expected outcome:** All PASS. The diagram, the stage list and the check list are byte for byte the same with and without added checks.

### Scenario 7: Four widths, and seen in the real page (post-merge, once)

**Covers:** AC7
**Steps:** Run `npx playwright test tests/e2e/gac-s18d-org-checks.spec.js` and read E1 to E5. Then in the throwaway repository add a version 2 rule file with two added checks and one entry with a mistyped check type, refresh the rule file in the gates view, and resize the window to 320, 767, 768 and 1024 pixels.
**Expected outcome:** The spec passes; the page lists the two checks and shows the mistyped entry once under `Rejected entries`; nothing overflows at any width. Remove the file afterwards.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
