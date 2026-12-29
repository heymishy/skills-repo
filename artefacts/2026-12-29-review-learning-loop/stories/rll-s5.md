## Story: Compare clean and same-session review on 10 stories

**Story ID:** rll-s5
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e2.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see both kinds of review run on the same stories and graded without labels**,
So that **I can decide whether clean-session review is worth its cost**.

## Benefit Linkage

**Metric moved:** A clean review session finds more
**How:** It produces the Meta Metric 2 reading and the decision that follows from it.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- Grading uses the blind sample from rll-s6, and the judge only if it passed rll-s7; otherwise a person grades.

## Dependencies

- **Upstream:** rll-s4, rll-s6, rll-s7
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given 10 stories not reviewed before, When the trial runs, Then each has one review from each context on the same files.

**AC2:** Given both sets of findings, When they are graded, Then the grader cannot see which context produced a finding.

**AC3:** Given the grades, When the trial report is saved, Then it shows worth-raising HIGH and MEDIUM counts, time and token cost for each context, and how many findings only one context raised.

**AC4:** Given the operator has read the report, When the decision is logged in `decisions.md`, Then `skills/review/SKILL.md` either requires a clean session with a stated fallback, or stays as it is.

## Out of Scope

- Trialling different models in the two contexts.
- Changing review criteria.

## NFRs

- Cost: the report states the token cost of both sets.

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
