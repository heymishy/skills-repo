# Review Report: Print an organisation's added checks as advisory lines on the command line and in continuous integration — Runs 1 and 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md`
**Date:** 2026-12-22
**Author and reviewer:** the same AI session wrote the story and ran this review; it is not independent.
**Categories run (all, no questions asked):** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no web route, no screen)
**Checked against:** `bin/skills` (the `validate` and `gate-advance` branches), `src/enforcement/working-copy-rules.js` (`thresholdRules`, `judgeRuleBytes`, `loadWorkingCopyRules`), `src/enforcement/governance-package.js` (`reportOrganisationRules`, `oneLine`, `findDorArtefact`), `src/enforcement/cli-gate-advance.js` (the one `thresholdRules` call and what is decorated), `src/enforcement/cli-outer-loop.js` (`SUPPORTED_GATES`, `resolveWithinRoot`), `src/web-ui/modules/gate-check-results.js` (`STAGE_GATES`), `src/enforcement/added-checks.js`, `governance/check-list.json` (which source files it cites line by line), the carry-forward points at the end of `decisions.md`.
**Outcome run 1:** 1 HIGH, 5 MEDIUM, 2 LOW, all applied to the story. **Run 2 (after the fixes): PASS, 0 HIGH, 0 MEDIUM, 2 LOW.**

## Run 1 findings (all applied)

- **[1-H1]** C / D — HIGH. AC1 said "an added check for the gate being validated", but an added check names one of five web stages (`discovery`, `benefit-metric`, `definition`, `test-plan`, `definition-of-ready`) while the command line takes gate names (`discovery-approved`, `definition-complete`, `dor-signed-off` and so on), and the existing rule reading in `thresholdRules` is inert for every gate except the three that read thresholds. As written the criterion could not be implemented or tested. Fixed: an explicit mapping from gate name to stage (the web's own `STAGE_GATES`, with `dor-signed-off` as the alias of the definition of ready), held once in a new module and asserted equal to the web's by a test; the two inner loop gates have no stage and print nothing.
- **[1-M1]** B — MEDIUM. AC4 said the CI report lists added checks "for a stage whose artefact the pull request changes". The built report judges one file, the story's definition of ready, so only the `definition-of-ready` stage can be reported. Fixed in AC4 and the constraints (the file in force is the base file, the head file that repairs an invalid base, or the checked out file in a local run, exactly the file whose settings the report already judges).
- **[1-M2]** E — MEDIUM. `gate-advance` returns the platform lines only when it fails (its success path returns the advance result undecorated), and its one `thresholdRules` call sits in `cli-gate-advance.js`, which `governance/check-list.json` cites 10 times line by line. Editing it would force a check list refresh for no gain. Fixed: the advisory lines are added in `bin/skills` (not cited) after either command has returned; the library functions are new and additive.
- **[1-M3]** C — MEDIUM. AC6 said control characters are "removed". The CI report already escapes them (`oneLine` turns each into `\uXXXX`), and removing would hide that something was there. Fixed: the same escaping, a 300 character bound, one line.
- **[1-M4]** D — MEDIUM. The carry-forward points of 2026-12-22 say to call the judge once per stage, not once per entry, and to catch the `TypeError` that `buildOrgCheckId` throws for an invalid name. Fixed in the constraints and AC7 (one call per run; any fault prints one fixed line and changes nothing).
- **[1-M5]** C — MEDIUM. AC2 said "no state is written differently" without saying how that is shown. Fixed: AC2 states the exit code and the bytes written by `gate-advance` are those without the file, and the test plan compares the written state file byte for byte with and without a failing block check.
- **[1-L1]** A — LOW. The line format `ADVISORY org-check:<name>: pass` is kept for the command line, and the CI report keeps its own prefix `ADVISORY (organisation rules): `, so a reader of either log recognises the existing convention. Applied.
- **[1-L2]** C — LOW. `not judged` needed a reason beyond the 1 MB case (an unreadable file, a path outside the repository, an unknown check type). Applied in AC5.

## Run 2 (re-read after the fixes)

- Traceability: the last item of spike section 4.9 (the command line and CI lines) is carried; the web refusal stays in gac-s18c.
- Scope: nothing changes an exit code; the malformed file refusal of gac-s10c1b and the CI report's own lines are untouched; the story does not edit `cli-outer-loop.js` or `cli-gate-advance.js`.
- AC quality: 7 criteria, each testable by a call to the library functions and by running `bin/skills` as a child process (the existing tests of gac-s10c1b and gac-s10c3b do both).
- Architecture: ADR-013 (the judge and reader are shared), no adapter.
- [2-L1] LOW. A `gate-advance` that is refused for sequencing before it reads any rules still prints advisory lines when a file with entries exists; that is intended (the lines are about the artefact, not about the move) and is stated in the test plan.
- [2-L2] LOW. A local run of the CI report (`GITHUB_BASE_REF` unset) judges the checked out file and says so (` (local run)`); the added lines carry the same suffix.

## Not settled

Nothing needs an owner decision beyond the definition of ready's questions.
