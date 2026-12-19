# AC Verification Script: Report, in continuous integration, how a story fares against the base branch's rule file (advisory)

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes the continuous integration (CI) step, the Assurance Gate check on a pull request, print what the organisation's rules would say about each story of the pull request's feature. The rules are taken from the rule file as it is on the branch the pull request merges into (the base branch), not from the pull request's own copy, so a pull request cannot quietly weaken the rules it is reported against. The report is advisory: it is lines in the job log, it never fails the check, and it never changes the check's result. The lines say so plainly. A person checks it using the automated checks and the messages they print.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10c3b-ci-report.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `75 passed, 0 failed`.
4. The checks numbered T46 to T63 need the base branch reader (story gac-s10c3a) to be merged first. Until then they cannot pass; that is expected, not a fault of this story.
5. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**What the report prints:** Every line starts with `ADVISORY (organisation rules): `. The first line says which version of the rule file was judged and its fingerprint (hash), for example `judged base origin/main hash <64 characters>`. The last line says what the acceptance criteria check (hard check 2 of the definition of ready, called H2) found for the story: `H2 PASS`, the check's own failure text, or `H2 not checked`. Nothing else from the story's checks is printed, and no text from the rule file is printed except the fingerprint, the reasons and, for a rejected setting, its short value with line breaks shown as escapes.

**Which story is used:** Story B, a test story with four acceptance criteria of which three are in Given/When/Then form. At the platform's own minimums (3 and 3) it passes; against the raised file (both minimums 4) it fails with `fewer than 4 ACs in Given/When/Then format (found 3)`.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary folder and git repository and removes it afterwards. This story has no web screen, so there is nothing to look at in a browser.

---

## Scenarios

### Scenario 1: The base branch's file decides, whatever the pull request does

**Covers:** AC1, AC1b

**Steps:**
1. Find the lines for T1 to T5 and T52.

**Expected outcome:**
> All say PASS. Where the base branch holds the raised file (minimums 4 and 4), the report's first line says `judged base origin/<branch> hash <the base file's fingerprint>` and its last line says `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`. This is the same whether the pull request's own file lowers the raise, removes the file, breaks it, turns it into a folder, or raises the minimums further. The pull request's file is never what is judged.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A file added by the pull request is not applied until it is merged

**Covers:** AC2

**Steps:**
1. Find the lines for T6, T7, T8 and T53.

**Expected outcome:**
> All PASS. When the base branch has no rule file, the first line ends `hash none`, the platform's own minimums are used (story B passes: last line `H2 PASS`), and when the pull request adds a file the report says `the head file governance/tenant-rules.json was not applied; it takes effect once merged`. When the pull request adds no file, that sentence is not printed.

**Result:** [ ] Pass  [ ] Fail
**Notes:** T8 pins one reading the story leaves open: a pull request file that is itself broken still counts as "present" for this sentence. The owner confirms it at definition of ready.

---

### Scenario 3: A repair pull request is judged by its own file, and rejected settings are listed

**Covers:** AC3

**Steps:**
1. Find the lines for T9, T10, T11, T40 and T54.

**Expected outcome:**
> All PASS. When the base file is broken (malformed) and the pull request's file is valid, the first line says `judged head governance/tenant-rules.json hash <the pull request file's fingerprint>`, and for each setting the platform refuses (for example a minimum below the platform's floor) one line says `rejected in the head file: <setting>, <value given>, <floor>`; a setting with no floor shows `none`. A value containing a line break stays on its one line with the break shown as an escape, so nobody can forge an extra report line.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: When neither file can be used, the report says so and judges nothing

**Covers:** AC4, AC6

**Steps:**
1. Find the lines for T12 to T20 and T56 to T59.

**Expected outcome:**
> All PASS, and they match this table. Each of these reports has two lines (the first line, then the `FAIL` line) and no `H2` line; the `FAIL` line is last.

| Base branch file | Pull request file | The FAIL line says |
|------------------|-------------------|--------------------|
| Broken | Broken | `FAIL base file is malformed: <reason>; head file is malformed: <reason>` |
| Broken | Missing | `... head file is absent` |
| Broken | A folder | `... head file could not be read: not-a-file` |
| Broken | Unreadable | `... head file could not be read: read-failed` |
| A folder or a submodule | Anything | `FAIL base file governance/tenant-rules.json could not be read: not-a-file` |
| Over 1 MB (megabyte) | Broken | `FAIL base file is malformed: the file is over 1 MB and cannot be read; head file is malformed: <reason>` |
| Over 1 MB | Valid | Judged by the pull request's file (the repair case, as in scenario 3) |

> A too-large file is never described as `re-run this job`.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: An unreachable base branch is a re-run, not a malformed file

**Covers:** AC5

**Steps:**
1. Find the lines for T21, T22 and T55.

**Expected outcome:**
> All PASS. When the base branch cannot be found, the report is two lines: the first says `judged none origin/<branch> hash none`, the last says `FAIL the base branch could not be read; re-run this job`. It never says the file is malformed, and prints no `H2` line.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A run on your own computer judges the file in front of you

**Covers:** AC7

**Steps:**
1. Find the lines for T23 to T27 and T61.

**Expected outcome:**
> All PASS. With no base branch named (or an empty name), the report judges the file in the working copy and every line ends ` (local run)`. A valid file gives the version line and the `H2` line; a missing file uses the platform's values; a broken file or a folder gives exactly the version line and one `FAIL checked-out file ...` line (`is malformed: <reason>` or `could not be read: not-a-file`) with no `H2` line. No git command is used on a local run.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: The first line always says what was judged, and a release branch is read as itself

**Covers:** AC8

**Steps:**
1. Find the lines for T28 and T60.

**Expected outcome:**
> Both PASS. Every report starts with `judged <base, head, checked-out or none> <branch or path> hash <fingerprint or none>` with the real values. For a pull request into a branch named `release-1` the line says `origin/release-1` and the rules judged are that branch's, not the main branch's.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The report never changes whether the check passes

**Covers:** AC9

**Steps:**
1. Find the lines for T46, T47, T48 and T63.

**Expected outcome:**
> All PASS. For a story already signed off, the check's existing two lines (`SKIP - dorStatus is signed-off ...` and `Results: 9 passed, 0 failed`) are unchanged, the exit code is 0 even when the report's last line is an `H2 FAIL`, and the report lines come in the error stream after the check's own lines. For a story that is not signed off and fails the existing check, the exit code is still 1 whatever the report says; for one that passes the existing check, the exit code is still 0.

**Result:** [ ] Pass  [ ] Fail
**Notes:** This is the point of the word "advisory": the pull request's check stays green or red exactly as before.

---

### Scenario 9: A fault in the report prints one line and changes nothing else

**Covers:** AC10, AC10b

**Steps:**
1. Find the lines for T33, T35, T49, T50 and T51.

**Expected outcome:**
> All PASS. When the base branch reader fails, is not connected, or git cannot be started, the report prints only `ADVISORY (organisation rules): the report could not be produced`, no half report comes before it, and the exit code and the check's other output are exactly what they were. When a story has no definition-of-ready file at all, the report prints only `no definition-of-ready file was found for <slug>; nothing was judged`, the exit code is still that of the existing check, and the "could not be produced" line is not printed.

**Result:** [ ] Pass  [ ] Fail
**Notes:** The story lists "the state file is unreadable" as an example fault; the report never reads that file, so no check covers it (see the test plan's story edits).

---

### Scenario 10: Environment variables do not choose the file

**Covers:** AC11

**Steps:**
1. Find the lines for T29 and T62.

**Expected outcome:**
> Both PASS. Setting `SKIP_RULE_FILE`, `CI`, `GITHUB_EVENT_NAME` and `GITHUB_HEAD_REF` (one at a time and all together) changes neither the file judged nor the report.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 11: A story file with no story reference gets the stated failure

**Covers:** AC13

**Steps:**
1. Find the lines for T30, T31 and T32.

**Expected outcome:**
> All PASS. A definition-of-ready file with no story reference header, judged against a raised base file, ends with `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`. This is expected for roughly 217 of 786 existing files and is not a defect. When the acceptance criteria check was not run, the last line is `H2 not checked`; a failure of any other check is never printed.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 12: One reading of the rule file, one lookup of the definition-of-ready file, and the check list

**Covers:** AC12, AC14

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines for T36 to T45 and T64 to T72.

**Expected outcome:**
> The command ends with `OK` and a number of entries. All lines say PASS. The new function that reads the base file's bytes and the existing function that reads the working copy file give the same answer for ten different files (apart from the extra list of rejected settings), the existing check returns exactly what it did before for five fixed stories (signed off, passing, failing, no file, and a story found in two folders), and every entry in the check list whose evidence is the Assurance Gate step that runs the story check (14 at the time of writing, found by that evidence and not by a fixed number) ends its note with `The same step also prints an advisory report of the organisation's rules judged by the base branch file; it does not fail CI.` while still saying CI does not enforce it. No other entry changed, the workflow file is unchanged, and no rule is read anywhere outside the shared governance package.

**Result:** [ ] Pass  [ ] Fail
**Notes:** Line endings: the checks that read committed files treat Windows and Unix line endings alike.

---

### Scenario 13: Speed, safety and audit (and the optional real pull request)

**Covers:** NFR performance, security, audit

**Steps:**
1. Find the lines N1, N2 and N3.
2. Optional, after merge: open a throwaway pull request into a branch whose rule file holds the raised minimums, with a story that has only three Given/When/Then criteria, then read the log of the Assurance Gate check, the step that runs the H-gate check.

**Expected outcome:**
> N1, N2, N3 PASS. One report takes well under a second; the strings `NOTE-CANARY` and `CANARY-KEY` from a test rule file never appear in any output and no network call is made; the first line of every report names the version judged and its fingerprint, and that fingerprint equals the one the command line prints for the same file. In the optional step, the job log shows the `ADVISORY (organisation rules):` lines for each story of the feature, the first line names the base branch, and the check itself is neither failed nor changed by them.

**Result:** [ ] Pass  [ ] Fail  [ ] Not run (optional step)
**Notes:** The optional step is the stated gap in the test plan: only a real pull request proves the log shows the lines and that the base branch reference exists in the check's checkout.

---

## What a person cannot check yet

The reader of the base branch itself is gac-s10c3a (a separate story); its own scenarios cover its outcomes. The gates view note is gac-s10c4a. Making the CI step blocking is a separate governance decision and is not part of this story: nothing here proves or changes whether the check can fail a pull request. This story has no web screen, so there is no layout or design check.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
