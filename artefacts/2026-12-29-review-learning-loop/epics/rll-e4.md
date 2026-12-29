## Epic: A reviewing skill changes only when its advice does not get worse

**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`
**Slicing strategy:** Vertical slice

## Goal

Old and new reviewing skills are compared on the same work before approval, and declined or low-graded findings reach the improvement agent.

## Out of Scope

- Reviewers that edit their own instructions without approval.
- Changes to acceptance criteria or policy floors.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Review findings worth raising | 25 of 46 (54%), unchecked | Up 10 points on a re-established baseline | It stops a change that lowers the worth-raising share. It closes the loop that should raise the worth-raising share. |

## Stories in This Epic

- [ ] Compare old and new versions of a reviewing skill before approving a change — `artefacts/2026-12-29-review-learning-loop/stories/rll-s9.md`
- [ ] Give declined and low-graded findings to the improvement agent — `artefacts/2026-12-29-review-learning-loop/stories/rll-s10.md`

## Human Oversight Level

**Oversight:** Medium
**Rationale:** Affects how the platform skills change; approval stays with a person.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable

Architecture guardrails (`.github/architecture-guardrails.md`) were available and checked.
