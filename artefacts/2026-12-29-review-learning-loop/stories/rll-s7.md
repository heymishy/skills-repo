## Story: Check the judge against a person on 20 findings

**Story ID:** rll-s7
**Epic reference:** `artefacts/2026-12-29-review-learning-loop/epics/rll-e3.md`
**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **grade 20 findings myself before seeing the judge grades**,
So that **the judge is used only if it agrees with me often enough**.

## Benefit Linkage

**Metric moved:** The judge agrees with a person
**How:** It produces the Meta Metric 1 reading and gates every later use of the judge.

## Architecture Constraints

- The person grades first; the judge grades are not shown or committed where the person can read them until the person has finished.

## Dependencies

- **Upstream:** rll-s6
- **Downstream:** rll-s5, rll-s9

## Acceptance Criteria

**AC1:** Given a sample of 20 findings, When the person grades them, Then the sheet shows no judge score, severity or run number.

**AC2:** Given both sets of grades, When they are compared, Then the result states how many of 20 agree on worth raising and lists each disagreement.

**AC3:** Given agreement on 16 or more, When the result is logged, Then the judge is marked usable for version comparison, with the judge model and date.

**AC4:** Given agreement on fewer than 16, When the result is logged, Then later stories use person grading and the assumption in `decisions.md` is marked invalidated.

## Out of Scope

- Tuning the judge to raise agreement on the same 20 findings.
- Re-checking on a schedule; a change of judge model calls for a new check.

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
