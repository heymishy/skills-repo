## Story: Record an outcome for every /review finding

**Story ID:** rll-s1
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **operator running a feature**,
I want to **record what was done about each story review finding**,
So that **I can show which findings changed something and which were set aside, and why**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It gives every `/review` finding a place where its outcome is written, which does not exist today.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- Outcomes are written in the review artefact on disk, which stays the record that `/trace` reads. Which findings block a gate does not change.

## Dependencies

- **Upstream:** None
- **Downstream:** rll-s2, rll-s3

## Acceptance Criteria

**AC1:** Given a review report with findings, When the operator resolves them, Then the report holds a "Finding outcomes" table that lists each finding ID, its severity and one outcome: fixed, declined or deferred.

**AC2:** Given a finding marked declined or deferred, When its row has no reason, Then the skill asks for one and does not accept the row without it.

**AC3:** Given a HIGH finding marked declined, When no named person is recorded against it, Then the HIGH finding still counts as open and the story stays blocked.

**AC4:** Given two or more LOW findings, When the operator closes them together, Then one row names every finding ID it covers, with one outcome and, for declined or deferred, one reason.

**AC5:** Given a re-run of the review, When a finding from an earlier run is resolved, Then its outcome is recorded against its original ID and the earlier report keeps the finding text.

## Out of Scope

- Adding outcomes to reviews written before this story.
- Inner-loop implementation reviews (rll-s2).

## NFRs

- Audit: a declined HIGH finding names the person and date.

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
