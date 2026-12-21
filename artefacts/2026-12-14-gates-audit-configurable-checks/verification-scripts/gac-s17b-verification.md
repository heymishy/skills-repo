# AC Verification Script: List the work in a connected repository's state file and open it on the status page

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds a list of the features and stories in a connected repository's `.github/pipeline-state.json`, and opens any story on the same status page as web work, showing only what the file records. It reads the file with the signed-in person's own token, as the product page already does.

**Before you start:**
1. Repository copy and Node; commands from the repository root; never the whole suite in a worktree.
2. The checks run with `node tests/check-gac-s17b-repo-work.js`; the total reads `39 passed, 0 failed`.
3. Scenarios 7 and 8 need staging: a product connected to a real repository that has a state file (the throwaway repository from the earlier staging pass will do), a second sign-in that cannot see it, and, if you have one, a private repository or one behind an organisation approval restriction.

**Reset between scenarios:** nothing to reset; the page only reads.

---

## Scenarios

### Scenario 1: The list

**Covers:** AC1, AC9

**Steps:**
1. Find T1 to T5, T34 and T35.
2. On staging open the gates view, follow "Work in the connected repository".

**Expected outcome:**
> Each feature shows name, track and stage with its stories under it and a link to each story's status page. More than 200 stories show 200 and say how many more. An organisation with no connected repository sees a notice and no list. A product with no repository has no link on the gates view.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: Opening a story

**Covers:** AC2, AC3, AC4

**Steps:**
1. Find T6 to T15.
2. Open a story whose review, test plan and definition of ready are recorded, and one whose stage says definition of done but has no done record.

**Expected outcome:**
> A stage reads Passed only when its own record says so (the table in the story). The second story's definition of done reads "Not recorded as passed" even though its stage points there. A stage with its record but no saved checks reads "Passed, checks not recorded"; one with saved checks lists them. A short-track feature reads Review as "Not applicable (short track)".

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Files that cannot be read

**Covers:** AC5

**Steps:**
1. Find T16 to T22.

**Expected outcome:**
> For a file that is missing, not JSON, not a state file, of an unknown version, too large, unreachable, or silent for 8 seconds, the page loads, one alert says in words why, and no stage reads Passed.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: Another organisation and bad addresses

**Covers:** AC7

**Steps:**
1. Find T25 to T29.

**Expected outcome:**
> A product of another organisation, a made-up product id, and an unknown feature or story all give the same plain "Not found" (404). In the tests the state file is not even requested for another organisation's product, and the token used is the signed-in person's own.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: Untrusted text

**Covers:** AC8

**Steps:**
1. Find T30 to T33.

**Expected outcome:**
> Markup in names appears as plain text, long names are cut, a wrongly typed value counts as missing, and a story called `__proto__` is harmless.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: The shared reader path and speed

**Covers:** AC2 (truncation), NFR

**Steps:**
1. Find T9, T36 to T39.
2. Run the product rollup tests and `node tests/check-gac-s17b-repo-work.js` alone.

**Expected outcome:**
> The truncated-file path gives the same page as the plain one; 500 stories list in under a second; no token or file text is in any log line.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: Staging, a repository this sign-in cannot see

**Covers:** AC6

**Steps:**
1. Sign in with the second account and open the list for the product.
2. If you have one, repeat with a private repository, and with one behind an organisation approval or single sign-on restriction.

**Expected outcome:**
> The page says "not found or not visible to this sign-in" and states that private repositories and organisation restrictions have not been tested. Record here what each real case actually did; this is the only place those cases are tested.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: Speed on a real file, and the layout (owner's own check)

**Covers:** NFR, AC10

**Steps:**
1. On staging time the list for a product whose state file is as large as this platform's own (about 2.4 million bytes), three times.
2. Open the list and a story page at 390 and 768 pixels wide.

**Expected outcome:**
> Record the times; the target is under 2 seconds, and a slower time is the evidence the owner needs to decide on a cache (confirmation C5). No sideways scrolling and no cut-off phrase at 390 and 768 pixels (this is the manual step of the recorded layout risk, confirmation C6).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## Sign-off

[ ] All scenarios pass  [ ] Failures logged in decisions.md
