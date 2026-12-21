## Epic: Every AI-judged check shows current, honest evidence or says it has none

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

Each model-judged check is mapped to a test, the tests are re-run on the models in use, and the view shows the result, its date and whether the judge has been checked against people.

## Out of Scope

- Choosing a different judge model or redesigning rubrics.
- Running evaluations when a page is opened.
- Presenting judge scores as proof before they are compared with human labels.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 1 (checks shown with a current evaluation) | No list of checks exists | At least 90% covered and in date (proposed) | gac-s7, gac-s8 |
| Metric 3 (a person who did not build it can understand the view) | Not yet measured | 4 of 5 questions for 4 of 5 people (proposed) | gac-s9 |
| Meta Metric 1 (the judge's scores can be cited) | Not measured | At least 90% agreement (proposed) | gac-s9 |
| Meta Metric 2 (the cost of a full refresh) | About $15 to $20 | Set after first refresh | gac-s8 |

## Stories in This Epic

- [ ] gac-s7: Map every AI-judged check to a test case set or mark it uncovered (`stories/gac-s7.md`)
- [ ] gac-s8 (superseded 2026-12-21): replaced by gac-s8a (`stories/gac-s8a.md`, the refresh engine and results store), gac-s8b (`stories/gac-s8b.md`, the real model call and command) and gac-s8c (`stories/gac-s8c.md`, the first real run, owner approved)
- [ ] gac-s9 (superseded 2026-12-21): replaced by gac-s9a (`stories/gac-s9a.md`, reliability on the gate panel) and gac-s9b (`stories/gac-s9b.md`, labelling a sample and the agreement record)

## Human Oversight Level

**Oversight:** High
**Rationale:** Touches how work is blocked, governance settings, credentials, evidence shown to sceptics or tenant isolation.

## Complexity Rating

**Rating:** 3

## Scope Stability

**Stability:** Unstable
