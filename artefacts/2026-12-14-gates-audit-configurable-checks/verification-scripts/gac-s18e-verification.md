# AC Verification Script: Print an organisation's added checks as advisory lines on the command line and in continuous integration

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md
**Technical test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md
**Script version:** 1
**Verified by:** [name] | **Date:** [date] | **Context:** [ ] Pre-code  [ ] Post-merge  [ ] Demo

---

## Setup

When you run `skills validate` or `skills gate-advance` on an artefact, and your organisation's version 2 rule file has added checks for that stage, the command now prints one extra line per check after the platform's own lines: `ADVISORY org-check:<name>: pass` or `...: fail: <message>`. The pull request report prints the same for the definition of ready file. These lines only advise: the exit code, the state written and the pull request result are exactly what the platform's own checks give. Only the web blocks on an added check set to `block`.

**Before you start:** a copy of the repository with the story built and Node installed; run only the files named here. Scenario 7 needs a local checkout with a version 2 rule file.

---

## Scenarios

### Scenario 1: Which gate prints which lines

**Covers:** AC1
**Steps:** Run `node tests/check-gac-s18e-advisory-lines.js` and read T1 to T12.
**Expected outcome:** All PASS. Each gate prints the lines of its own stage (the definition of ready under either of its two names); lines come after the platform's; the platform's lines and exit code are exactly as without the file; the gate to stage mapping equals the web's.

### Scenario 2: A blocking check only advises here

**Covers:** AC2
**Steps:** Read T13 to T19.
**Expected outcome:** All PASS. A failing `block` check prints `(blocks on the web only)`; nothing is refused because of it; `gate-advance` writes exactly the same state as without the file.

### Scenario 3: Nothing else changes

**Covers:** AC3
**Steps:** Read T20 to T31 and run `node tests/check-gac-s10c1b-cli-thresholds.js`.
**Expected outcome:** All PASS. No file, a version 1 file, no entries for the stage, the two later gates, a malformed or unreadable file: output and exit code are exactly as before.

### Scenario 4: The pull request report

**Covers:** AC4
**Steps:** Read T32 to T40 and run `node tests/check-gac-s10c3b-ci-report.js`.
**Expected outcome:** All PASS. The report adds the lines for the definition of ready file from the file in force, after its own lines; the job's result is unchanged.

### Scenario 5: Not judged, and safe lines

**Covers:** AC5, AC6
**Steps:** Read T41 to T51.
**Expected outcome:** All PASS. An artefact over 1 MB, an unreadable file, a path outside the repository and an unknown check type each print `not judged` and never `fail`; control characters are shown as escapes, each line is one line of at most 300 characters.

### Scenario 6: A fault never changes the result

**Covers:** AC7
**Steps:** Read T52 to T56 and N1.
**Expected outcome:** All PASS. The judge runs once per run; a fault prints one fixed line and leaves the platform output and exit code alone; ten entries over 1 MB add under a second.

### Scenario 7: Seen on the real command line (post-merge, once)

**Covers:** AC1, AC2, AC4
**Steps:** In a local checkout add a version 2 `governance/tenant-rules.json` with a `block` check (`text-absent` `TODO` at `definition-of-ready`) and a `warn` check (heading `Security` at `definition`). Run `node bin/skills validate <a definition artefact> definition-complete` and `node bin/skills validate <a definition of ready file that contains TODO> definition-of-ready`, noting the exit code each time, then remove the file and run both again. Then run `node bin/skills validate --story <slug> --ci`.
**Expected outcome:** With the file, the advisory lines appear after the platform's and the exit codes equal those without the file; the CI mode prints its own lines then the advisory ones and exits as before. Remove the file afterwards.

### Scenario 8: The check list is still true

**Covers:** the architecture constraint on the cited files
**Steps:** Read H1 to H3 and run `node scripts/check-gate-list.js`.
**Expected outcome:** No error; `cli-outer-loop.js` and `cli-gate-advance.js` are unchanged.

---

## Sign-off

[ ] All scenarios pass  [ ] Scenarios with failures noted: ______
