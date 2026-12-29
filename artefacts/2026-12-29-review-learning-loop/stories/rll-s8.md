## Story: Test whether the implementer declines planted bad comments

**Story ID:** rll-s8
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e3.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **run a fixed set of empty or wrong findings past the implementer**,
So that **I know whether it can say no**.

## Benefit Linkage

**Metric moved:** Planted bad comments declined
**How:** It produces the Metric 2 reading.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- Planted findings run only in a throwaway worktree; nothing from a planted run is committed to a story branch or a review record.

## Dependencies

- **Upstream:** rll-s2 (the implementer can decline)
- **Downstream:** rll-s10

## Acceptance Criteria

**AC1:** Given a set of 15 planted findings, each labelled empty or wrong with the reason, When the set is run, Then the result counts how many were declined, accepted or deferred.

**AC2:** Given a planted run has finished, When the repository is inspected, Then no planted finding appears in any commit or review record.

**AC3:** Given the set is run again after a skill change, When the results are compared, Then the same 15 findings were used and both runs name the skill versions.

## Out of Scope

- Planting findings in real reviews.
- Planting defects in code to test what reviewers miss.

## NFRs

- Safety: the run has no push access to the repository.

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
