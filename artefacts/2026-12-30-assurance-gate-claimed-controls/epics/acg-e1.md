## Epic: A merge is checked against what the platform says it checks

**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`
**Slicing strategy:** Walking skeleton

## Goal

A pull request is tied to its story, compared with the files and policy floors that story must respect, and its instruction versions are recorded. The operator can make the scope and floor checks block, and the README says exactly which checks block, which report and which are not machine-checked. The thinnest end-to-end path is acg-s2 plus acg-s3 in report-only mode.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    WF[assurance-gate.yml]\n    GATE[run-assurance-gate.js]\n    ID[enforcement: story identity]\n    SCOPE[enforcement: scope check]\n    FLOOR[enforcement: floor check]\n    HASH[governance-package: hashes]\n    DOR[DoR template and skill]\n    WF --> GATE\n    GATE --> ID\n    GATE --> SCOPE\n    GATE --> FLOOR\n    GATE --> HASH\n    DOR --> SCOPE\n    DOR --> HASH"}}---

## Out of Scope

- A model judge comparing the diff with the story.
- Making the H1 to H9 readiness step blocking.
- A second GitHub identity, required reviews or `CODEOWNERS`.
- Showing the new checks in the web gates view or making them tenant-configurable.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| M1 claimed controls that act on a seeded violation | 0 of 3 | 3 of 3 | Builds each control |
| M2 untrue README assurance statements | 4 found | 0 | Corrects first, updates on delivery |
| M3 honest pull requests wrongly failed | Not yet established | 0 in 20 before blocking | Report-only first, then a summary for review |

## Stories in This Epic

- [ ] acg-s1 — The README describes what the assurance gate does today
- [ ] acg-s2 — CI identifies the story a pull request delivers, without guessing
- [ ] acg-s3 — The gate reports files changed outside the signed-off list
- [ ] acg-s4 — The gate reports policy floors a pull request does not meet
- [ ] acg-s5 — The trace records instruction hashes and reports changes since sign-off
- [ ] acg-s6 — The operator switches the scope and floor checks to blocking

## Human Oversight Level

**Oversight:** High
**Rationale:** the work changes the required merge gate; a mistake can block every merge or pass what it should stop.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Unstable
