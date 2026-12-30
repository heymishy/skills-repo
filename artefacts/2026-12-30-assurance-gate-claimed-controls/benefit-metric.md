## Benefit Metric: Assurance gate enforces the controls the platform says it does

**Status:** Active — targets agreed by the metric owner, 2026-12-30
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Date defined:** 2026-12-30
**Metric owner:** Hamish King, Platform Owner
**Reviewers:** Hamish King, Platform Owner. No reviewer from outside engineering is available; this is a solo-maintained repository.

---

## Tier Classification

**⚠️ META-BENEFIT FLAG:** No

---

## Tier 1: Product Metrics (User Value)

### Metric 1 (M1): Claimed controls that act on a seeded violation

| Field | Value |
|-------|-------|
| **What we measure** | How many of the three controls act on one deliberate violating pull request, run through the gate's own entry point: scope and floor checks fail it, the hash check reports it |
| **Baseline** | 0 of 3 |
| **Target** | 3 of 3, with the scope and floor checks switched to blocking |
| **Minimum validation signal** | 3 of 3 reported while report-only |
| **Measurement method** | One seeded case per control, kept as automated tests, plus one real trial pull request per control before it is switched to blocking. Run by the agent, confirmed by the metric owner |
| **Feedback loop** | If a control does not act on its seeded case, it is not switched to blocking and the README does not claim it |

### Metric 2 (M2): README assurance statements that are untrue

| Field | Value |
|-------|-------|
| **What we measure** | README statements about what CI enforces or records that the workflows do not implement |
| **Baseline** | 4 found so far (hash verification, scope contract, floors, where traces are stored); the README has not been audited in full |
| **Target** | 0 among statements about the assurance gate and traces |
| **Minimum validation signal** | The 4 found are corrected in the first story delivered |
| **Measurement method** | Each statement checked against the workflow that implements it, at first delivery and again at feature close |
| **Feedback loop** | An untrue statement is corrected before the feature can reach definition of done |

### Metric 3 (M3): Honest pull requests wrongly failed by a new check

| Field | Value |
|-------|-------|
| **What we measure** | Pull requests a new check would have failed although the change was legitimate and needed no correction, per check |
| **Baseline** | Not yet established. Will be measured from report-only results |
| **Target** | 0 in the last 20 code-changing pull requests before a check is switched to blocking |
| **Minimum validation signal** | No more than 2 in 20; above that the check stays report-only and is redesigned |
| **Measurement method** | The metric owner reviews each report-only failure and marks it legitimate or not |
| **Feedback loop** | The metric owner decides whether to switch each check to blocking, fix it, or leave it report-only |

---

## Metric Coverage Matrix

| Metric | Stories that move it | Coverage status |
|--------|---------------------|-----------------|
| M1 | acg-s2, acg-s3, acg-s4, acg-s5, acg-s6 | Covered |
| M2 | acg-s1, acg-s6 | Covered |
| M3 | acg-s3, acg-s4, acg-s6 | Covered |

---

## What This Artefact Does NOT Define

- Individual story acceptance criteria — those live on story artefacts
- Implementation approach — that is the definition and spec skills
- Sprint targets or velocity — these metrics are outcome-based, not output-based
