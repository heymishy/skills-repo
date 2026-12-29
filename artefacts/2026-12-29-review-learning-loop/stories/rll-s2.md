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
**How:** It measures the share of findings with an outcome, and supplies the blind sample the review trial grades for Meta Metric 1 (the judge agrees with a person) and Meta Metric 2 (a clean review session finds more).

## Architecture Constraints

- ADR-011 (artefact-first): the new script ships under this story, with tests written first, and merges only through a reviewed pull request.
- The script is `scripts/review-findings.js`. It changes no review file and blocks no gate.
- The sample is written to `workspace/review-sample/sample.md` and its key to `workspace/review-sample/key.json`, outside any folder the script or a gate reads.

## Dependencies

- **Upstream:** rll-s1
- **Downstream:** The review trial

## Acceptance Criteria

**AC1:** Given a start date, When the report runs, Then it covers only the review files of stories whose first review is dated on or after it, and an option limits it to the first 10 such stories.

**AC2:** Given covered files where every finding has a valid outcome row, When the report runs, Then it prints 100%, with counts for HIGH, MEDIUM, LOW and HIGH plus MEDIUM together, counting each finding once per story and each ID named in a LOW group row.

**AC3:** Given a covered finding with no row, or in a file with no outcomes table, When the report runs, Then it lists the file and finding ID as missing.

**AC4:** Given a row with an outcome word other than fixed, declined or deferred, a declined or deferred row with no reason, or a declined HIGH with no name or date, When the report runs, Then it lists the row and does not count it as recorded.

**AC5:** Given a file whose findings are not in the `templates/review-report.md` format or the inner-loop format that rll-s1 sets, or that yields no findings without saying it has none, When the report runs, Then it lists the file as unread and leaves it out of the percentage.

**AC6:** Given the same files, sample size and seed, When the sample is drawn twice, Then the same story review findings are selected.

**AC7:** Given a drawn sample, When it is written, Then each item has a neutral number, the finding text and the story text it refers to; finding IDs, severity words, run number and review context are removed from it; and the key file maps each number back.

## Out of Scope

- Calling a model: grading is done in the trial.
- Back-filling old review files.
- Sampling inner-loop findings: they concern code, not story text.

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
