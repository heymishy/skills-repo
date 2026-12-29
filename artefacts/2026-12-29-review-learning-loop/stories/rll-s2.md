## Story: Report missing outcomes and draw a blind sample of findings

**Story ID:** rll-s2
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e1.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **run one script that lists findings without an outcome and draws a sample with no labels on it**,
So that **I can read the outcome metric and grade findings without knowing where they came from**.

## Benefit Linkage

**Metric moved:** Findings with a recorded outcome
**How:** It measures the share of findings with an outcome, and supplies the blind sample the review trial grades.

## Architecture Constraints

- ADR-011 (artefact-first): the changed skills and new script ship under this story, with tests written first. Changes to skills, templates and `scripts/` merge only through a reviewed pull request.
- The script reads files on disk and changes no review file. It reports and does not block a gate.

## Dependencies

- **Upstream:** rll-s1
- **Downstream:** The review trial

## Acceptance Criteria

**AC1:** Given review files that all carry outcomes, When the report runs, Then it prints 100% with separate counts for HIGH, MEDIUM and LOW, counting each ID named in a LOW group row.

**AC2:** Given a finding missing from an outcomes table, When the report runs, Then it lists the file and finding ID.

**AC3:** Given a review file it cannot parse, When the report runs, Then it lists the file as unread and leaves it out of the percentage.

**AC4:** Given a sample size and a seed, When the sample is drawn twice, Then the same findings are selected.

**AC5:** Given a drawn sample, When it is written, Then each item holds the finding and the story text it refers to, with severity, run number and review context removed, and the key is written to a separate file.

## Out of Scope

- Calling a model: grading is done in the trial.
- Back-filling old review files.

## NFRs

- Performance: finishes in under 30 seconds over the whole `artefacts/` folder.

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
