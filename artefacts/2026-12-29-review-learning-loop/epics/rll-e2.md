## Epic: The operator knows whether a clean review session is worth it

**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`
**Slicing strategy:** Vertical slice

## Goal

Each review says how it was run, and a 10-story comparison has settled whether the story review requires a clean session.

## Out of Scope

- Inner-loop reviews, which already use fresh subagents.
- Comparing different models.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| A clean review session finds more | Authoring-session review of the same 10 stories | 25% more worth-raising HIGH and MEDIUM | The comparison needs each review labelled, which existing records do not do consistently. It produces the Meta Metric 2 reading and the decision that follows from it. |

## Stories in This Epic

- [ ] Record how each story review was run — `artefacts/2026-12-29-review-learning-loop/stories/rll-s4.md`
- [ ] Compare clean and same-session review on 10 stories — `artefacts/2026-12-29-review-learning-loop/stories/rll-s5.md`

## Human Oversight Level

**Oversight:** Medium
**Rationale:** Experimental, and it may change how every story is reviewed.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable

Architecture guardrails (`.github/architecture-guardrails.md`) were available and checked.
