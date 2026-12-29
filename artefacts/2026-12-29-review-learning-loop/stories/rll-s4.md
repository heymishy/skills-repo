## Story: Record how each story review was run

**Story ID:** rll-s4
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e2.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see in every review report whether it ran in the authoring session or a clean one**,
So that **clean and same-session reviews can be compared later**.

## Benefit Linkage

**Metric moved:** A clean review session finds more
**How:** The comparison needs each review labelled, which existing records do not do consistently.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The clean reviewer is given the review skill and artefact files only, never the authoring conversation.

## Dependencies

- **Upstream:** None
- **Downstream:** rll-s5

## Acceptance Criteria

**AC1:** Given a review report, When it is written, Then it states "Review context: authoring session" or "Review context: clean session".

**AC2:** Given an operator asks for a clean review, When a new agent or session is available, Then it receives only the review skill and the paths of the artefact files, and the report says clean session.

**AC3:** Given no new agent or session is available, When a clean review is asked for, Then the skill says so and the report says authoring session.

## Out of Scope

- Making clean-session review required (rll-s5 decides).
- Inner-loop reviews, which already use fresh subagents.

## NFRs

- None identified.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
