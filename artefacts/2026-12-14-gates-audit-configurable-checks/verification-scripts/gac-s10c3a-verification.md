# AC Verification Script: Read the rule file from the base branch for the continuous integration report

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3a-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story adds a small reader that fetches the organisation's rule file exactly as it is on the branch a pull request merges into, so a pull request cannot quietly weaken the rules it is reported against. It says plainly whether the file is there, missing, not a file, too large or not reachable, and a failure to read is never mistaken for a malformed file. It only reads bytes: it judges nothing and prints no report (that is the next story, gac-s10c3b). A person checks it using the automated checks and the lines they print.

**Before you start:**
1. Have a copy of the repository and Node and git installed. Commands are run from the repository root.
2. The checks for this story run with `node tests/check-gac-s10c3a-base-rules-reader.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `44 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and confirm they describe the behaviour you want. Post-merge: run the command and read the lines named in each scenario.

**What the exit numbers mean:** the command `node scripts/read-base-rules.js --ref <branch>` ends with a number. 0 means the file was read and its exact bytes were printed. 1 means the branch has no such file. 2 means the branch could not be reached or read, or the command was misused or crashed. 3 means the path is there but is not a plain file (a folder, a submodule or a link). 4 means the file is over 1 MB (1048576 bytes). Every number other than 0 prints nothing on standard output.

**Reset between scenarios:** Nothing to reset. Each check builds its own temporary git repository and removes it afterwards.

---

## Scenarios

### Scenario 1: The reader exists and does not exist before the build

**Covers:** the "fails before code" control, AC9

**Steps:**
1. Before the code is written, run the test file and read the first failure.
2. After the build, find the line for T1.

**Expected outcome:**
> Before the build the file fails at once with a "module not found" reason for the new reader, not a syntax error. After the build T1 says PASS: the reader offers the four functions (read a file from a branch, read it through the wired reader, set the reader, wire it to a repository).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: A branch that cannot be reached, and no branch given

**Covers:** AC1

**Steps:**
1. Find the lines for T10, T14, T15 and T16.

**Expected outcome:**
> All PASS. A branch that does not exist ends with 2 and prints nothing. Running with no `--ref` ends with 2 and prints one line on the error stream saying a ref is needed, so a local run can never read the wrong branch by accident. A branch name starting with a dash is also refused with 2, so it is never taken as an option by git.

**Result:** [ ] Pass  [ ] Fail
**Notes:** The dash rule comes from a review note, not a numbered criterion.

---

### Scenario 3: A missing file is told apart from a crash

**Covers:** AC2

**Steps:**
1. Find the lines for T5, T11, T17, T18 and T19.

**Expected outcome:**
> All PASS. A branch that holds no rule file ends with 1 and prints nothing. If git cannot be started, or the reader itself throws, the command ends with 2, never 1, so a crash can never be read as "no file". A git call that never started counts as a failed call.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: A read failure partway through is not a missing file

**Covers:** AC3

**Steps:**
1. Find the lines for T8, T9, T12 and T20.

**Expected outcome:**
> All PASS. When only the final read fails, or only the size check fails, the answer is "not reachable" (2). A repository whose file object has really been deleted ends with 2 and prints nothing. A size that is not a number is also treated as not reachable.

**Result:** [ ] Pass  [ ] Fail
**Notes:** On Windows the deleted file is read-only; the check clears that first, so a failure there is about the reader and not the cleanup.

---

### Scenario 5: A plain file comes back byte for byte

**Covers:** AC4

**Steps:**
1. Find the lines for T4, T13, T21, T22, T23 and T27.

**Expected outcome:**
> All PASS. The command ends with 0 and prints exactly the file's bytes: a byte order mark stays, bytes that are not valid text stay, line endings are not changed, and no newline is added at the end. The same answer comes back when the command is run from a sub-folder of the repository. The reader returns the bytes as raw data, not as text. The default file is `governance/tenant-rules.json`; `--file` chooses another. A file marked executable is still a plain file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A folder, a submodule or a link is named, not read

**Covers:** AC5

**Steps:**
1. Find the lines for T6, T24, T25 and T26.

**Expected outcome:**
> All PASS and match this table. In every case nothing is printed on standard output.

| What is at the path on the base branch | Exit number | Outcome name |
|----------------------------------------|-------------|--------------|
| A plain file (including an executable one) | 0 | bytes |
| Nothing | 1 | absent |
| A branch that cannot be reached or read | 2 | ref-unavailable |
| A folder, a submodule or a symbolic link | 3 | not-a-file |
| A file over 1 MB (1048576 bytes) | 4 | too-large |

A submodule is reported as "not a file" (3) and never as "missing" (1).

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: The size limit

**Covers:** AC6

**Steps:**
1. Find the lines for T7, T28, T29 and T30.

**Expected outcome:**
> All PASS. A 2 MB file ends with 4 (not 2), printing nothing. A file of exactly 1048576 bytes is read in full and printed. A file one byte larger ends with 4.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: The unwired reader refuses loudly

**Covers:** AC7

**Steps:**
1. Find the line for T2.

**Expected outcome:**
> PASS. Using the reader before it is connected stops with exactly the message `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` and never returns an empty or safe-looking answer.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: The wired reader reads each branch's own file

**Covers:** AC8

**Steps:**
1. Find the lines for T3, T32, T33 and T34.

**Expected outcome:**
> All PASS. In a copy of the install with two branches holding different rule files, asking the wired reader for each branch returns that branch's own bytes (two different answers), never the file in the working folder. Wiring it to a different repository follows that repository; an unknown branch says "not reachable". The command-line entry point `bin/skills` holds exactly one wiring call, in the branch that handles `validate --story <slug> --ci`, before the checks run, and its other usage messages are unchanged.

**Result:** [ ] Pass  [ ] Fail
**Notes:** Whether that call sits inside the "catch" that the next story adds around the report is checked in that story.

---

### Scenario 10: One implementation of the git calls

**Covers:** AC9

**Steps:**
1. Find the lines for T35 and T36.

**Expected outcome:**
> Both PASS. The git commands that read the base branch appear in one file only, `src/enforcement/base-rules-reader.js`. The command-line script just calls the reader and maps the answer to an exit number. No file under `src/` depends on anything in `scripts/`, because the runtime image does not hold that folder.

**Result:** [ ] Pass  [ ] Fail
**Notes:** The check looks for the word `ls-tree`, not `cat-file`, because two other scripts in the repository already use `cat-file`.

---

### Scenario 11: Nothing leaks, no network, nothing else changed

**Covers:** the exit-code rule for standard output and error, NFR security and performance, the touchpoint list

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines T31, T37 to T41 and N1, N2, N3.

**Expected outcome:**
> The command ends with `OK`. All lines say PASS. Every failure number prints nothing on standard output and at most one line on the error stream; the text of the rule file never appears on any failure; no network call is made; the workflow file `assurance-gate.yml` is not edited and the earlier base-flag reader and the working-copy report still pass their own checks; the source-reading checks give the same answers on a file saved with Windows line endings; and reading a file takes four short git calls.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

The report that judges these bytes, names each outcome in words and sets the validator's exit code is gac-s10c3b, and a real pull request run of it needs that story and the workflow. Whether the wiring call sits inside that report's "catch" is checked there. How the command-line script picks its repository root (its own install folder or the current folder) is not stated in the story; the checks accept either.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
