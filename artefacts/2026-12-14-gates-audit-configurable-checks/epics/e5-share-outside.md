## Epic: A sceptic without an account can check the rules safely

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

Someone who is not a platform user can be given read-only access to one organisation's rules view and nothing else.

## Out of Scope

- Read-only access to any piece of work or its results.
- Editing of any kind through this route.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 3 (a person who did not build it can understand the view) | Not yet measured | 4 of 5 questions for 4 of 5 people (proposed) | gac-s16 |
| Metric 4 (people open the view and come back) | 0 | 3 people, 2 returning, in 4 weeks (proposed) | gac-s15, gac-s16 |
| Tier 3 metric (no exposure through the read-only view) | 0 | 0 | gac-s15, gac-s16 |

## Stories in This Epic

- [ ] gac-s15: Decide and build how read-only access is granted and withdrawn (`stories/gac-s15.md`)
- [ ] gac-s16: Show the rules view read-only to someone without an account (`stories/gac-s16.md`)

## Human Oversight Level

**Oversight:** High
**Rationale:** Touches how work is blocked, governance settings, credentials, evidence shown to sceptics or tenant isolation.

## Complexity Rating

**Rating:** 3

## Scope Stability

**Stability:** Unstable
