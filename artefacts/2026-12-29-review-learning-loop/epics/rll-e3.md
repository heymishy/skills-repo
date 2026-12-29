## Epic: Review advice and the implementer response to it can be measured

**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`
**Slicing strategy:** Vertical slice

## Goal

A blind sample of findings can be graded, the judge has been checked against a person, and the implementer has been tested on findings that deserve a no.

## Out of Scope

- Grading every finding.
- Measuring defects that reviewers miss.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Review findings worth raising | 25 of 46 (54%), unchecked | Up 10 points on a re-established baseline | It produces the worth-raising share that Metric 3 tracks. |
| The judge agrees with a person | Not yet established | 18 of 20 | It produces the Meta Metric 1 reading and gates every later use of the judge. |
| Planted bad comments declined | Not yet established | At least 80% of 15 | It produces the Metric 2 reading. |

## Stories in This Epic

- [ ] Grade a blind sample of review findings — `artefacts/2026-12-29-review-learning-loop/stories/rll-s6.md`
- [ ] Check the judge against a person on 20 findings — `artefacts/2026-12-29-review-learning-loop/stories/rll-s7.md`
- [ ] Test whether the implementer declines planted bad comments — `artefacts/2026-12-29-review-learning-loop/stories/rll-s8.md`

## Human Oversight Level

**Oversight:** Medium
**Rationale:** Measurement that later decisions will rest on.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable

Architecture guardrails (`.github/architecture-guardrails.md`) were available and checked.
