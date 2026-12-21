## Story: Print an organisation's added checks as advisory lines on the command line and in continuous integration

**Defined 2026-12-22. Fifth of five stories that replace gac-s18. It carries the last item of `spikes/gac-s18-spike.md` section 4.9. Reviewed in `review/gac-s18e-review-1.md` (runs 1 and 2, 2026-12-22, which changed the story as listed there). Test plan, verification script and an unsigned definition of ready written 2026-12-22.**

**Story ID:** gac-s18e
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]
**hasDesignSystemTrack:** false

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's added checks reported when I run the gate on the command line and in the pull request report**,
So that **I hear about a failure before I confirm on the web, without the command line or CI ever blocking on my organisation's own addition**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability)
**How:** The same judge runs on every surface, with the web the only blocking one.

## Architecture Constraints

- ADR-013: the command line (`bin/skills validate` and `gate-advance`) and the CI advisory report (`reportOrganisationRules`, gac-s10c3b) call `evaluateAddedChecks` of gac-s18b (`src/enforcement/added-checks.js`) with the entries from `interpretTenantRules` of gac-s18a. They read the working copy file (command line) or the base branch file (CI) as gac-s10c1b and gac-s10c3a already do. No surface reimplements a check type.
- Which entries apply to which gate: an added check names one of the five web stages; the gate each stage is checked against is the one the web uses (`STAGE_GATES` in `src/web-ui/modules/gate-check-results.js`): `discovery-approved` is `discovery`; `benefit-metric-active` is `benefit-metric`; `definition-complete` is `definition`; `test-plan-complete` is `test-plan`; `definition-of-ready` and its alias `dor-signed-off` are `definition-of-ready`. Any other gate (`branch-complete`, `definition-of-done`) has no stage, so no line is printed for it. The mapping is held once, in a new module `src/enforcement/added-check-advice.js`, and a test asserts it equals the web's.
- Advisory only: a failing added check, in either mode, prints an advisory line after the platform lines and never changes the exit code, the state written or the result on any surface (decisions of 2026-12-18: `block` applies on the web only). The lines are added in `bin/skills` after the validator or `gateAdvance` has returned, so `src/enforcement/cli-gate-advance.js` and `cli-outer-loop.js` (both cited line by line by `governance/check-list.json`) are not edited.
- The artefact is the file named on the command line, resolved as `validate` resolves it (relative to the repository root, refused outside it); in CI it is the story's definition of ready file (`findDorArtefact`), so CI reports the `definition-of-ready` stage only. It is read once, as UTF-8, and the judge is called once for the stage, not once per entry (gac-s18b's carry-forward).
- The file that decides which entries exist is read by the existing readers: nothing is parsed here. The working copy file is read as in `working-copy-rules.js` (a new function beside the existing ones returns the entries and never changes what the existing functions return); the base file bytes come from `readBaseBranchFile` as in the report.
- An older command line refuses a version 2 file (spike 4.5); this story does not change that.
- Nothing from the file is run, and no line holds more than 300 characters.

## Dependencies

- **Upstream:** gac-s18a and gac-s18b (merged), gac-s10c1b, gac-s10c3a, gac-s10c3b (merged).
- **Downstream:** None.

## Acceptance Criteria

**AC1:** Given a version 2 working copy file with an added check for the stage of the gate being validated (the mapping above), When `skills validate <artefact> <gate>` runs, Then after the platform lines it prints one line per added check of that stage, `ADVISORY org-check:<name>: pass` or `ADVISORY org-check:<name>: fail: <message>` (the message is the entry's, or the judge's own text when there is none), in the file's order, and the exit code and every platform line are exactly what the platform checks alone give.

**AC2:** Given the same file with a `block` mode check that fails, When `skills validate` and `skills gate-advance` run, Then the lines say advisory and add `(blocks on the web only)`, nothing is refused because of it, the exit code is what the platform checks alone give, and the state `gate-advance` writes is byte for byte what it writes without the file.

**AC3:** Given a version 1 file, no file, a malformed or unreadable file, an added check for another stage, or a gate with no stage (`branch-complete`, `definition-of-done`), When the command runs, Then the output and exit code are exactly those of before this story.

**AC4:** Given the pull request report of gac-s10c3b, When the file in force (the base branch file, or the head file when it repairs a base with no valid rules, or the checked out file in a local run) holds added checks for `definition-of-ready`, Then the report lists them after its own lines as `ADVISORY (organisation rules): org-check:<name>: pass` or `...: fail: <message>` for the story's definition of ready file, and the job's exit code is unchanged (a local run adds the ` (local run)` suffix the report already adds to its lines).

**AC5:** Given an artefact over 1 MB, an artefact that cannot be read, a path outside the repository, or an entry the judge cannot judge, When the lines are printed, Then each affected line reads `ADVISORY org-check:<name>: not judged: <reason>` (the judge's own detail with its leading `Not judged: ` removed, so the words appear once; never `fail`), and the exit code is unchanged.

**AC6:** Given hostile text in a message or name, When it is printed, Then every control character and line separator is shown as an escape (`\uXXXX`, as the report already does), the line is one line, and a line longer than 300 characters is cut.

**AC7:** Given any fault while the advisory lines are being built, When the command runs, Then one line `ADVISORY org-check: the advisory lines could not be produced` is printed after the platform lines and the exit code and platform output are unchanged; and the judge is called at most once per run.

## Out of Scope

- The web (gac-s18c), the view (gac-s18d), editing (gac-s11a, gac-s11b).
- Declared continuous integration checks (gac-s13, gac-s14).
- Any change to the exit code, the refusal on a malformed file, or `cli-outer-loop.js`.

## NFRs

- **Performance:** under 1 second added, with a 1 MB artefact and ten entries.
- **Security:** pure; no value run; a value from the file is escaped and bounded.
- **Accessibility:** None identified.
- **Audit:** None identified.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [x] ACs are testable without ambiguity
- [x] Out of scope is declared (not "N/A")
- [x] Benefit linkage is written (not a technical dependency description)
- [x] Complexity rated
- [x] No dependency on an incomplete upstream story (gac-s18a, gac-s18b, gac-s10c1b, gac-s10c3a and gac-s10c3b are merged)
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
