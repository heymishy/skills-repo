# AC Verification Script: Show proposed changes to the rule file and who approved them, read from GitHub

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s11b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s11b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

The gates view gains a block, `Proposed changes (not in force)`, listing the open pull requests on the organisation's own repository that change its rule file: who opened each, who approved it and who asked for changes, as GitHub records them, and what each would change beside what is in force. It also shows the newest change already merged, who merged it, and whether it is the file now in force. The platform only displays this; it never approves, merges or enforces anything, and the organisation's own repository settings do the enforcing. Everything is read with the signed-in person's own GitHub access.

**Before you start:** a copy of the repository with the story built and Node installed; run only the files named here. Scenario 9 needs a staging or local server, a product connected to a throwaway repository, a second GitHub account to approve with, and a signed-in person.

---

## Scenarios

### Scenario 1: Who approved

**Covers:** AC1
**Steps:** Run `node tests/check-gac-s11b-proposed-changes.js` and read T1 to T14.
**Expected outcome:** All PASS. Two pull requests with different approvers show two different rows; a later request for changes removes an approval, a later comment does not, a dismissed approval counts for nobody; only pull requests that change the rule file are listed, newest first, at most ten.

### Scenario 2: What a pull request would change

**Covers:** AC2
**Steps:** Read T15 to T20.
**Expected outcome:** All PASS. Each pull request shows the three columns, the rejections and the sentence that it applies only after the merge; one that deletes the file says so.

### Scenario 3: The newest merged change

**Covers:** AC3, AC4
**Steps:** Read T21 to T31.
**Expected outcome:** All PASS. A change merged by its own author with no approval says `merged by the person who proposed it, with no approval recorded`; an account GitHub no longer names is shown as unknown; a direct commit says so; the view says whether the merged file is the one in force.

### Scenario 4: When GitHub cannot be read

**Covers:** AC5, AC7
**Steps:** Read T32 to T39 and T47 to T52.
**Expected outcome:** All PASS. A timeout, no access and a repository this person cannot see each give a plain message in the block, the rest of the page is unchanged and no old list is shown as current; no repository means no block and no call.

### Scenario 5: One read in five minutes, per person

**Covers:** AC6
**Steps:** Read T40 to T46.
**Expected outcome:** All PASS. A second view within five minutes makes no call and shows the list's age; another person makes their own read; a failure is never remembered.

### Scenario 6: The wiring

**Covers:** AC8
**Steps:** Read T53 to T58 and H1, H2.
**Expected outcome:** All PASS. Unwired, the adapter refuses to run; wired, two pull requests with different approvers come back as two different rows; the real request sends the person's own token and only ever reads.

### Scenario 7: Hostile text, many files, many rows

**Covers:** AC9, AC10
**Steps:** Read T59 to T67.
**Expected outcome:** All PASS. Markup in a title, login or file shows as plain text and is logged nowhere; long titles are cut; eleven pull requests show ten and say one more exists; a pull request of over 100 files says only the first 100 were checked.

### Scenario 8: Four widths

**Covers:** AC11
**Steps:** Run `npx playwright test tests/e2e/gac-s11b-proposed-changes.spec.js` and read E1 to E5.
**Expected outcome:** The browser spec passes at 320, 767, 768 and 1024 pixels with ten long rows.

### Scenario 9: Seen against real GitHub (post-merge, once)

**Covers:** AC1, AC3, AC5
**Steps:** In the throwaway repository, open a pull request that changes `governance/tenant-rules.json`, have the second account approve it, then open the gates view for the product. Then have the second account ask for changes and reload after five minutes. Merge it as its author with no approval on a second pull request and reload. Finally sign in as a person who cannot see the repository.
**Expected outcome:** The first reload lists the pull request with the approver; the second shows the request for changes instead; the merged pull request without approval says `merged by the person who proposed it, with no approval recorded`; the last person sees `proposed changes could not be read`. Nothing is written to the repository by the platform at any point. Close the pull requests afterwards.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
