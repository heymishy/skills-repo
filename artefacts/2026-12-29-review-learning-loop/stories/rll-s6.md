## Story: Grade a blind sample of review findings

**Story ID:** rll-s6
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e3.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **have a judge grade a sample of findings without knowing where they came from**,
So that **I can tell whether review advice is worth raising**.

## Benefit Linkage

**Metric moved:** Review findings worth raising
**How:** It produces the worth-raising share that Metric 3 tracks.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The judge model comes from `.github/context.yml` (ADR-004). Finding text is sent only to the model provider already configured.

## Dependencies

- **Upstream:** None
- **Downstream:** rll-s5, rll-s7, rll-s9

## Acceptance Criteria

**AC1:** Given a set of review files, When a sample of a stated size is drawn, Then each item holds the finding and the story text it refers to, with severity, run number and review context removed.

**AC2:** Given a graded sample, When the summary is written, Then each finding has correct, debatable, incorrect or unsure, and a thoroughness score on the grading grid stated in the discovery source.

**AC3:** Given items graded unsure, When the share worth raising is calculated, Then they are left out of the score and counted separately.

**AC4:** Given the same sample and seed, When the draw is repeated, Then the same findings are selected.

## Out of Scope

- Grading every finding.
- Judging what reviewers failed to find.

## NFRs

- Cost: the sample size is set by the operator before each run.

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
