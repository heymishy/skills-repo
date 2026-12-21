# AC Verification Script: Run an organisation's added checks on the web, record each result, and refuse the move on when a blocking one fails

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18c.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18c-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

When someone confirms a stage on the web, the platform's checks run and each result is saved. This story adds the organisation's own checks (from a version 2 rule file) to that run: each is judged against the confirmed artefact, saved with the name `org-check:<name>` and the hash of the file in force, and shown to the person. A check set to `warn` shows a failure and lets the person continue; one set to `block` stops the move on. The command line and CI are a later story.

**Before you start:** a copy of the repository with the story built and Node installed; run only the files named here. Scenario 7 needs a staging or local server with a product connected to a throwaway repository and a person who may confirm stages.

---

## Scenarios

### Scenario 1: The resolver carries the lists

**Covers:** AC1
**Steps:** Run `node tests/check-gac-s18c-web-added-checks.js` and read T1 to T6.
**Expected outcome:** All PASS. A version 2 file gives its lists; every other situation gives empty lists; two organisations never see each other's.

### Scenario 2: Results are saved together with the platform's

**Covers:** AC2
**Steps:** Read T7 to T13.
**Expected outcome:** All PASS. One save holds the platform rows and the added rows; an added row is named `org-check:<name>`, carries the check's own mode and the same rule file hash as the others.

### Scenario 3: Nothing changes when there are no added checks

**Covers:** AC3
**Steps:** Read T14 to T24 and run `node tests/check-gac-s4-web-check-results.js` and `node tests/check-gac-s10b2a-rule-columns.js`.
**Expected outcome:** All PASS. No file, a version 1 file, other stages, unreadable or malformed files, test mode: the rows, the notice and the refusals are exactly as before.

### Scenario 4: A warning check warns

**Covers:** AC4, AC6
**Steps:** Read T25 to T28, T37 to T39.
**Expected outcome:** All PASS. The person sees `Your organisation's check <name> did not pass: <message>` apart from the platform's failures, can continue, and the failure is saved. A passing added check never softens a platform failure.

### Scenario 5: A blocking check blocks, at every stage

**Covers:** AC5
**Steps:** Read T29 to T36.
**Expected outcome:** All PASS at discovery, benefit metric, definition, test plan and definition of ready: the move is refused with the usual wording, the organisation's check named, and the results are saved first.

### Scenario 6: Unreadable, large, hostile, recorded

**Covers:** AC7, AC8, AC9, AC10, AC11
**Steps:** Read T40 to T53.
**Expected outcome:** All PASS. An artefact that cannot be read or is over 1 MB is "not judged", never a failure; rejected entries are stored with their reasons but no message or description text is stored or logged; two organisations stay apart; a save failure is said plainly and a blocking failure still blocks; ten checks over 1 MB add under a second.

### Scenario 7: Seen in the real page (post-merge, once)

**Covers:** AC4, AC5
**Steps:** In the throwaway repository add a version 2 rule file with a `warn` check (heading `Security considerations` at `definition`) and refresh the rule file in the gates view; confirm a definition stage whose artefact has no such heading. Then change the check to `block`, refresh and confirm again.
**Expected outcome:** First the page shows the organisation's warning and you can continue; second you are refused with the organisation's check named. Remove the file afterwards.

### Scenario 8: The check list is still true

**Covers:** the architecture constraint on `journey.js`
**Steps:** Read T54 to T57 and run `node scripts/check-gate-list.js`.
**Expected outcome:** No error; the validator file is unchanged.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
