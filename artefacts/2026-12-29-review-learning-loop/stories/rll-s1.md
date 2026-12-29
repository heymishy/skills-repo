## Story: Record an outcome for every review finding

**Story ID:** rll-s1
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **operator running a feature**,
I want to **record what was done about each finding from the story review and the inner-loop reviews**,
So that **I can show which findings changed something and which were set aside, and why**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It gives every finding from both kinds of review one place where its outcome is written, and keeps the findings a fix currently removes.

## Architecture Constraints

- ADR-011 (artefact-first): the changed skills and new script ship under this story, with tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- Outcomes are written in the review artefact on disk, which stays the record that `/trace` reads. Which story review findings block a gate does not change.
- `scripts/lib/review-outcome.js` keeps its current results for pass and fix-required inputs.
- Implementation review severities map as Critical to HIGH, Important to MEDIUM, Minor to LOW.

## Dependencies

- **Upstream:** None
- **Downstream:** rll-s2 and the review trial

## Acceptance Criteria

**AC1:** Given a story review report or an implementation review file with findings, When the findings are resolved, Then the file holds a "Finding outcomes" table listing each finding ID, its severity and one outcome: fixed, declined or deferred.

**AC2:** Given a finding marked declined or deferred, When its row has no reason, Then the skill asks for one and does not accept the row without it.

**AC3:** Given a HIGH or Critical finding marked declined, When no named person is recorded against it, Then it still counts as open and the story or task is not accepted.

**AC4:** Given two or more LOW findings, When they are closed together, Then one row names every finding ID it covers.

**AC5:** Given an inner-loop finding the implementer disagrees with, When the implementer answers declined with a reason, Then a finding below Critical lets the task complete without a code change.

**AC6:** Given an inner-loop review that needed a fix, When the record is saved, Then it holds the original findings as well as the post-fix result.

**AC7:** Given a story review report, When it is written, Then it states "Review context: authoring session" or "Review context: clean session".

## Out of Scope

- Adding outcomes to reviews written before this story.
- Changing what any reviewer looks for.
- Requiring a clean session for story review: the trial decides that.

## NFRs

- Audit: a declined HIGH or Critical finding names the person and date.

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
