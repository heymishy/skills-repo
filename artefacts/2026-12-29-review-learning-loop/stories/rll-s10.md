## Story: Give declined and low-graded findings to the improvement agent

**Story ID:** rll-s10
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e4.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **have the improvement agent learn from findings that were declined or graded low**,
So that **reviewing skills change in response to how their advice turned out**.

## Benefit Linkage

**Metric moved:** Review findings worth raising
**How:** It closes the loop that should raise the worth-raising share.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The improvement agent may propose changes to skill files and evaluation suite entries only, never to acceptance criteria or policy floors.
- Trace and finding reads go through the existing interfaces; the agent cannot target its own skill.

## Dependencies

- **Upstream:** rll-s1, rll-s2, rll-s6, rll-s9
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given declined or low-graded findings that share a pattern, When the improvement agent runs, Then it writes a proposal that cites the finding IDs.

**AC2:** Given a proposal about reviewer behaviour, When it is written, Then it states a habit to practise with an example, not only a ban.

**AC3:** Given the proposals already waiting when this story starts, When it is done, Then each is accepted, rejected or deferred with a reason by a person.

**AC4:** Given a proposal targets a reviewing skill, When it is offered for approval, Then it carries the rll-s9 comparison.

## Out of Scope

- Running the improvement agent on a schedule.
- Merging any proposal without a person.

## NFRs

- Audit: each proposal decision names the person and date.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
