## Story: Let the implementer decline an inner-loop finding and keep the original findings

**Story ID:** rll-s2
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **implementing agent and the operator running it**,
I want to **answer an inner-loop review finding with fixed, declined or deferred**,
So that **a wrong finding can be refused on the record and a fixed one is not lost**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It records outcomes for the second source of findings and keeps the findings that a fix currently removes from the structured record.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- `scripts/lib/review-outcome.js` keeps its current results for pass and fix-required inputs.
- Implementation review severities map as Critical to HIGH, Important to MEDIUM, Minor to LOW.

## Dependencies

- **Upstream:** rll-s1 (the outcome words and table)
- **Downstream:** rll-s3

## Acceptance Criteria

**AC1:** Given a reviewer finding the implementer disagrees with, When the implementer answers "declined" with a reason, Then the task can complete without a code change and the record shows the finding, the outcome and the reason.

**AC2:** Given a review that needed a fix, When the task completes, Then the saved review record holds the original findings as well as the post-fix result.

**AC3:** Given a declined Critical finding with no named person, When the review outcome is decided, Then the task is not accepted.

**AC4:** Given the implementation review file for a story, When it is saved, Then every finding in it has an outcome, with Minor findings individually or in a named group.

## Out of Scope

- Changing what the two inner-loop reviewers look for.
- The `/review` report (rll-s1).

## NFRs

- None identified.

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
