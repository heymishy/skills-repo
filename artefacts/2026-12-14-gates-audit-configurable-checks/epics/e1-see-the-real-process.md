## Epic: Anyone signed in can see the real process and check any gate

**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Slicing strategy:** Walking skeleton
**Architecture guardrails:** `.github/architecture-guardrails.md` was available and checked.

## Goal

A signed-in person opens one picture of the outer and inner loops, drawn from a list of the checks that really exist, and can select any gate to see what it tests and where its rule lives.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    UI[src/web-ui/routes gates views]\n    PKG[src/enforcement shared package]\n    LIST[check list data file]\n    TEN[tenant rule files]\n    DB[(results stores)]\n    EVAL[evaluation refresh script]\n    CLI[command line and MCP]\n    UI --> PKG\n    CLI --> PKG\n    PKG --> LIST\n    PKG --> TEN\n    PKG --> DB\n    EVAL --> LIST\n    EVAL --> DB"}}---

## Out of Scope

- Showing what happened to a particular piece of work (epic 2).
- New evaluation runs and reliability figures (epic 3).
- Tenant settings or editing (epic 4).

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Metric 1 (checks shown with a current evaluation) | No list of checks exists | At least 90% covered and in date (proposed) | gac-s1 |
| Metric 2 (the diagram matches what actually runs) | No diagram | 0 mismatches (proposed) | gac-s1, gac-s2 |
| Metric 3 (a person who did not build it can understand the view) | Not yet measured | 4 of 5 questions for 4 of 5 people (proposed) | gac-s2, gac-s3 |
| Metric 4 (people open the view and come back) | 0 | 3 people, 2 returning, in 4 weeks (proposed) | gac-s2, gac-s3 |

## Stories in This Epic

- [ ] gac-s1: List every gate and check in one language-neutral file (`stories/gac-s1.md`)
- [ ] gac-s2: Draw the outer and inner loop diagram from the check list (`stories/gac-s2.md`)
- [ ] gac-s3: Select a gate to see what it tests and where its rule lives (`stories/gac-s3.md`)

## Human Oversight Level

**Oversight:** Medium
**Rationale:** A new read-only screen and a data list; reviewed at pull request.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable
