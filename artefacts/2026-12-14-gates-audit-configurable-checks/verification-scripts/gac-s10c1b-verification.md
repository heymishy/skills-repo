# AC Verification Script: Apply an organisation's raised thresholds on the command line, advisory for its own rules

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c1b.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c1b-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

This story makes the two command-line entry points (`gate-advance` and `validate`) read the organisation's rule file from the working copy, refuse when it asks for more than a story has, say plainly what they judged, and say they are advisory. A person checks it with the automated checks, and then by typing the commands in Scenario 9 on a throw-away copy.

**Before you start:**
1. Have a copy of the repository and Node installed. Commands are run from the repository root unless a step says otherwise.
2. The checks for this story run with `node tests/check-gac-s10c1b-cli-thresholds.js`. The whole suite runs with `npm test`, the repository's own test command.
3. After the code is written the file prints one line per check starting PASS or FAIL and ends with a total such as `70 passed, 0 failed`.
4. Pre-code sign-off: read the scenarios and the sentences quoted below and confirm they are what you want the command line to say. Post-merge: run the command and read the lines named.

**The example stories:** Story A has 3 acceptance criteria, all written Given, When, Then. Story B has 4 criteria and only 3 are written Given, When, Then. Story C has 4, all Given, When, Then. Story D has 2. The example organisation file asks for at least 4 criteria and at least 4 in Given, When, Then form.

**Reset between scenarios:** Nothing to reset for the automated checks. Scenario 9 says how to remove its temporary folder.

---

## Scenarios

### Scenario 1: A raised number stops the command line

**Covers:** AC1, AC2, AC3

**Steps:**
1. Find the lines for checks T1, T2, T3 and T4, T5 in the output.

**Expected outcome:**
> All say PASS. With the organisation's file in place, story A is refused at the definition check with `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`, and story B is refused at definition of ready with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`, both with a failing exit code and the pipeline state file left exactly as it was. The same story B is refused by `validate` with the same words. T4 and T5 show the same stories are accepted when there is no file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 2: The other five gates never look at the file

**Covers:** AC4

**Steps:**
1. Find the fifteen lines T6 to T20 and the line T69.

**Expected outcome:**
> All PASS. For discovery, benefit metric, test plan, branch complete and definition of done, a missing, unreadable or broken rule file makes no difference at all to the result and the state file, and these gates do not even read the file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 3: Branch complete is called as before

**Covers:** AC5

**Steps:**
1. Find the lines T21 and T22.

**Expected outcome:**
> Both PASS. Branch complete gets exactly the information it got before this story; the organisation's numbers travel separately.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 4: The command line says what it judged

**Covers:** AC6, AC7, AC11

**Steps:**
1. Find the lines T23 to T29 and T45 to T57.

**Expected outcome:**
> All PASS. With no file the command line prints `No rule file in this working copy; the platform values apply. The web judges the default branch file.` With a valid file it prints `Organisation rules judged: working copy governance/tenant-rules.json hash ` followed by a 64-character fingerprint and a full stop. In every case (file or no file, pass or fail, both entry points) it also prints `Advisory: the command line judges your working copy file; the web judges the default branch file.` These lines come before the check's own message and are on the error output, not the normal output.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 5: The fingerprint does not depend on line endings

**Covers:** AC8

**Steps:**
1. Find the lines T30, T31, T32 and N3.

**Expected outcome:**
> All PASS. The same file saved with Windows line endings, with Unix line endings, or with an invisible byte-order mark prints the same fingerprint, equal to the fingerprint the web records. A file with different content prints a different one.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 6: A file that cannot be read stops the command

**Covers:** AC9

**Steps:**
1. Find the lines T33, T34 and T35.

**Expected outcome:**
> All PASS. When the file's place holds a folder, or the computer refuses permission to read it, the command exits with a failure, leaves the state file as it was, and says the rule file `governance/tenant-rules.json` could not be read, with no technical stack trace and no personal folder path.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 7: A file that cannot be understood stops the command

**Covers:** AC10

**Steps:**
1. Find the lines T36 to T44.

**Expected outcome:**
> All PASS. For each of seven kinds of broken file (not valid JSON, empty, not an object, no schema version, a forbidden key, a repeated key, over 10,240 bytes) the command exits with a failure, leaves the state alone, and names the reason in the same words the web uses. A story that would pass at the platform's own numbers is still refused, because a rule that cannot be understood must not quietly become a weaker rule. The message never repeats text from the file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 8: Nothing changes for an organisation with no file, and the web agrees

**Covers:** AC12, AC13

**Steps:**
1. Find the lines T58 to T62.

**Expected outcome:**
> All PASS. About 570 real readiness files and stories from this repository give exactly the results they gave before, at both entry points, and five of them also through the real command. For story B with the raised file, the web and the command line name the same failing check with the same message, both naming the number 4.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 9: Try it yourself on a temporary copy (command-line demonstration)

**Covers:** AC3, AC6, AC7, AC9, AC10, AC11 (a person's own look at the real command)

This uses a throw-away copy so nothing in your repository changes. The sample stories and readiness files come from the fixture folder `tests/fixtures/gac-s10c1b/`, which the story's build creates.

**Steps (PowerShell):**
1. From the repository root, type:
   ```powershell
   $repo = (Get-Location).Path
   $demo = Join-Path $env:TEMP "gac-s10c1b-demo"
   if (Test-Path $demo) { Remove-Item $demo -Recurse -Force }
   New-Item -ItemType Directory $demo | Out-Null
   Copy-Item bin $demo -Recurse
   New-Item -ItemType Directory "$demo\src" | Out-Null
   Copy-Item src\enforcement "$demo\src\enforcement" -Recurse
   Copy-Item src\sync "$demo\src\sync" -Recurse
   Copy-Item governance $demo -Recurse
   Copy-Item package.json $demo
   Copy-Item tests\fixtures\gac-s10c1b\artefacts $demo -Recurse
   Copy-Item tests\fixtures\gac-s10c1b\.github $demo -Recurse
   Set-Location $demo
   ```
   (bash: `repo=$PWD; demo=$(mktemp -d); cp -r bin package.json governance $demo; mkdir $demo/src; cp -r src/enforcement src/sync $demo/src; cp -r tests/fixtures/gac-s10c1b/artefacts tests/fixtures/gac-s10c1b/.github $demo; cd $demo`)
2. Type: `node bin/skills validate artefacts/f1/dor/story-b-dor.md definition-of-ready`
   **Expect:** The command prints a line starting `No rule file in this working copy; the platform values apply.`, then `Advisory: the command line judges your working copy file; the web judges the default branch file.`, then it succeeds (it prints `validate OK`). Type `echo $LASTEXITCODE` (bash: `echo $?`): it prints `0`.
3. Make the organisation's file. Type: `New-Item -ItemType Directory governance -Force | Out-Null; Copy-Item "$repo\tests\fixtures\gac-s10c-tenant-rules-raised.json" governance\tenant-rules.json`. Then type the step 2 command again.
   **Expect:** A line `Organisation rules judged: working copy governance/tenant-rules.json hash ` followed by 64 letters and digits and a full stop, the advisory line, then `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`. `echo $LASTEXITCODE` prints a number other than `0`.
4. Type: `node bin/skills gate-advance f1 story-b dor-signed-off artefacts/f1/dor/story-b-dor.md dorStatus=signed-off`
   **Expect:** The same three lines, the command fails, and `.github/pipeline-state.json` is unchanged (check by typing `(Get-Item .github\pipeline-state.json).LastWriteTime` before and after: the value must not change).
5. Break the file. Type: `Set-Content governance\tenant-rules.json "{ not json"` then the step 2 command.
   **Expect:** The command fails and the message includes `not valid JSON`. It does not print the advisory "platform values apply" and does not succeed.
6. Make the file a folder. Type: `Remove-Item governance\tenant-rules.json; New-Item -ItemType Directory governance\tenant-rules.json | Out-Null` then the step 2 command.
   **Expect:** The command fails and the message says the rule file `governance/tenant-rules.json` could not be read.
7. Clean up. Type: `Set-Location ..; Remove-Item $demo -Recurse -Force`.

**Expected outcome:**
> What you see matches the Expect lines above at each step. A failing run never changes the state file.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

### Scenario 10: The check list stays true, and speed, safety and audit

**Covers:** AC14, NFR performance, security, audit

**Steps:**
1. Run `node scripts/check-gate-list.js` and read the last line.
2. Find the lines T63 to T68, T70, N1 and N2.

**Expected outcome:**
> The command ends with `OK` and a number of entries. All lines say PASS, including the line with a deliberate one-line shift that proves the checker notices a moved line. The command line reads the file exactly once, makes no network call, and prints only the fingerprint and the reason, never text from the file. T67 proves the check list now says the command line is advisory. Lines T63, T64 and T66 already pass before the code is written; T67 does not.

**Result:** [ ] Pass  [ ] Fail
**Notes:**

---

## What a person cannot check yet

CI (continuous integration) reporting of an organisation's rules arrives with gac-s10c3. Stricter modes on the web are gac-s10c2. A stricter minimum at the definition stage is enforced only on the web: the command line judges a working copy file that can be deleted locally, and nothing in CI judges `definition-complete`. This is a recorded risk for the owner.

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

**Overall verdict:** [ ] All pass  [ ] Failures found
