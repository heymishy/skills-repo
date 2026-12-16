## Epic: An organisation can tighten its own checks and never weaken the minimum

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

An organisation keeps its own rule files in its repository, edits them through an approval step, declares its CI checks, and every surface applies the same result without ever going below the platform floor.

## Out of Scope

- Weakening or removing a platform floor check.
- Reading CI settings from platforms other than GitHub.
- Automated agents editing any criteria.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 2 (the diagram matches what actually runs) | No diagram | 0 mismatches (proposed) | gac-s10, gac-s13, gac-s14 |
| Metric 5 (tenants use the configurability) | 0 | 1 other tenant in 8 weeks (proposed) | gac-s10, gac-s11, gac-s12, gac-s13 |
| Meta Metric 3 (a tenant's edit can be scored fairly) | No tenant editing | 5 of 5 (proposed) | gac-s12 |
| Tier 3 metric (no edit takes effect below a platform floor) | 0 | 0 | gac-s10, gac-s11 |
| Tier 3 metric (no model-judged edit takes effect without an approver and passing test cases) | 0 | 0 | gac-s12 |
| Tier 3 metric (no tenant CI credential outside the secrets store) | 0 | 0 | gac-s14 |

## Stories in This Epic

- [ ] gac-s10: Read an organisation's rule files on every surface and enforce the minimum (`stories/gac-s10.md`)
- [ ] gac-s11: Edit a code-rule threshold with a named approver (`stories/gac-s11.md`)
- [ ] gac-s12: Edit an AI check's criteria only with passing test cases and an approver (`stories/gac-s12.md`)
- [ ] gac-s13: Declare an organisation's CI checks and show them on the diagram (`stories/gac-s13.md`)
- [ ] gac-s14: Read CI checks from GitHub and flag differences from what was declared (`stories/gac-s14.md`)

## Human Oversight Level

**Oversight:** High
**Rationale:** Touches how work is blocked, governance settings, credentials, evidence shown to sceptics or tenant isolation.

## Complexity Rating

**Rating:** 3

## Scope Stability

**Stability:** Unstable
