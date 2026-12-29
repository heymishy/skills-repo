## Story: Report review findings that have no recorded outcome

**Story ID:** rll-s3
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **run one command that lists findings without an outcome**,
So that **I can read Metric 1 for any set of stories without opening each file**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It measures the share of findings with an outcome and shows which are missing.

## Architecture Constraints

- ADR-011 (artefact-first): a new or changed skill, script or check ships under this story, with its tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The check reads files on disk and changes none. It reports and does not block a gate in this story.

## Dependencies

- **Upstream:** rll-s1, rll-s2
- **Downstream:** Metric 1 reading after 10 stories

## Acceptance Criteria

**AC1:** Given a feature whose review files all carry outcomes, When the command runs, Then it prints 100% with separate counts for HIGH, MEDIUM and LOW.

**AC2:** Given a review file with a finding missing from the outcomes table, When the command runs, Then it lists that file and finding ID.

**AC3:** Given a LOW group row naming several IDs, When the command runs, Then each named ID counts as recorded.

**AC4:** Given a review file in a format the command cannot parse, When it runs, Then it lists the file as unread and leaves it out of the percentage.

## Out of Scope

- Blocking a pipeline stage on missing outcomes: the metric owner decides that if the minimum signal is missed.
- Back-filling old review files.

## NFRs

- Performance: finishes in under 30 seconds over the whole `artefacts/` folder.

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
