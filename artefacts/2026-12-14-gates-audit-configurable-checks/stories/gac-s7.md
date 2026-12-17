## Story: Map every AI-judged check to a test case set or mark it uncovered

**Story ID:** gac-s7
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see for every model-judged check which test cases measure it, or that none do**,
So that **no check looks measured when it is not**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation)
**How:** It establishes the coverage baseline for Metric 1.

## Architecture Constraints

- Rubrics in `skills/*/EVAL.md` are the source; this story does not change their criteria (product constraint 3).
- The mapping is hand-entered in `governance/eval-coverage.json`. The script checks that every cited case file and rubric anchor line exists, as `scripts/check-gate-list.js` does for the check list.
- Each rubric names its corpus as `.github/skills/<skill>/corpus/`, but the folders are `skills/<skill>/corpus/`. The script maps to the real folders and reports the stale path; it does not edit a rubric.

## Dependencies

- **Upstream:** gac-s1
- **Downstream:** gac-s8, gac-s12

## Acceptance Criteria

**AC1:** Given the check list, When the mapping is run, Then every model-judged entry names its test cases or reads "uncovered".

**AC2:** Given a check mapped to a rubric file that does not exist, When the script runs, Then it fails naming the check.

**AC3:** Given the mapping, When the coverage count is produced, Then it reports covered, uncovered and neither, and the neither count is zero.

**AC4:** Given a check is mapped to test cases, When the mapping is read, Then each case names the check it measures and includes at least one input the check must fail; a set without one reads "uncovered".

## Out of Scope

- Writing new test cases to close gaps (decided after the count is known).
- Running anything against a model (gac-s8).

## NFRs

- **Performance:** Finishes in under 30 seconds.
- **Security:** No credentials needed.
- **Accessibility:** Not applicable: no screen.
- **Audit:** None identified.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
