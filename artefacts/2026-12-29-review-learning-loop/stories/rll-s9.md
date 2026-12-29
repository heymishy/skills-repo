## Story: Compare old and new versions of a reviewing skill before approving a change

**Story ID:** rll-s9
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e4.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **run both versions of a reviewing skill on the same revisions and see their grades**,
So that **I approve a change only when the advice did not get worse**.

## Benefit Linkage

**Metric moved:** Review findings worth raising
**How:** It stops a change that lowers the worth-raising share.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The comparison informs a human approval and never merges a change.

## Dependencies

- **Upstream:** rll-s6, rll-s7
- **Downstream:** rll-s10

## Acceptance Criteria

**AC1:** Given a proposed change to a reviewing skill, When the comparison runs, Then both versions review the same stated revisions and the report names them.

**AC2:** Given both sets of findings, When they are graded, Then the grader cannot see which version produced a finding.

**AC3:** Given the new version has a lower worth-raising share, When the report is shown, Then it says so before any other result.

**AC4:** Given fewer than 20 gradable findings for either version, When the report is written, Then it says the sample is too small to compare.

## Out of Scope

- Comparing implementation skills.
- Automatic approval or rejection.

## NFRs

- Cost: the report states the token cost of the comparison.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
