## Story: Print an organisation's added checks as advisory lines on the command line and in continuous integration

**Defined 2026-12-22 (story only; not yet reviewed, test planned or taken to a definition of ready). Fifth of five stories that replace gac-s18. It carries the last item of `spikes/gac-s18-spike.md` section 4.9.**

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

- ADR-013: the command line (`bin/skills validate`, `gate-advance`) and the CI advisory report (gac-s10c3b) call `evaluateAddedChecks` of gac-s18b with the entries from `interpretTenantRules` of gac-s18a; they read the working copy file (command line) or the base branch file (CI) as gac-s10c1b and gac-s10c3a already do. No surface reimplements a type.
- Advisory only: a failing added check, in either mode, prints an advisory line after the platform lines and never changes the exit code on any surface; CI never changes its result for it (decisions of 2026-12-18, `block` applies on the web only).
- An older command line refuses a version 2 file (spike 4.5); this story does not change that.
- Nothing from the file is run.

## Dependencies

- **Upstream:** gac-s18a, gac-s18b, gac-s10c1b, gac-s10c3a, gac-s10c3b.
- **Downstream:** None.

## Acceptance Criteria

**AC1:** Given a version 2 working copy file with an added check for the gate being validated, When `skills validate` runs, Then after the platform lines it prints one line per added check of that stage, `ADVISORY org-check:<name>: pass` or `ADVISORY org-check:<name>: fail: <message>`, and the exit code is exactly what the platform checks alone give.

**AC2:** Given the same file with a `block` mode check that fails, When `skills validate` and `gate-advance` run, Then the lines say advisory, nothing is refused because of it and no state is written differently.

**AC3:** Given a version 1 file, no file, or a malformed file, When the command runs, Then the output and exit code are exactly those of before this story.

**AC4:** Given the pull request report of gac-s10c3b, When the base branch file holds added checks for a stage whose artefact the pull request changes, Then the report lists them as advisory lines and the job's result is unchanged.

**AC5:** Given an artefact over 1 MB, When the lines are printed, Then each says `not judged`.

**AC6:** Given hostile text in a message or name, When it is printed, Then control characters are removed and the line is one line.

## Out of Scope

- The web (gac-s18c), the view (gac-s18d), editing (gac-s11).

## NFRs

- **Performance:** under 1 second added.
- **Security:** pure; no value run.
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
- [x] No dependency on an incomplete upstream story
- [x] NFRs identified (or explicitly "None")
- [x] Human oversight level confirmed from parent epic
