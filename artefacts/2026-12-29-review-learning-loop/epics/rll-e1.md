## Epic: Every review finding ends with a recorded outcome, and review advice can be sampled

**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`
**Slicing strategy:** Vertical slice

## Goal

Every finding from the story review and the inner-loop reviews ends as fixed, declined or deferred with the original text kept, and the operator can list what is missing and grade a blind sample.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    REVIEW[skills/review] --> OUT[review artefact: finding outcomes]\n    INNER[skills/subagent-execution] --> RO[scripts/lib/review-outcome.js] --> OUT\n    OUT --> SCRIPT[report and blind sample script] --> TRIAL[review trial]"}}---

## Out of Scope

- Comparing old and new versions of a reviewing skill: deferred until outcomes exist.
- Feeding findings to the improvement agent: deferred until outcomes exist.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Findings with a recorded outcome | No outcome field; some trace for 43% of findings | 100% | rll-s1 records outcomes; rll-s2 reports what is missing |

The other measured metrics are read by the trial in `artefacts/2026-12-29-review-learning-loop/spikes/review-trial.md`.

## Stories in This Epic

- [ ] Make the definition-of-ready check see open HIGH review findings (short track, build first): `artefacts/2026-12-29-review-learning-loop/stories/rll-s3.md`
- [ ] Record an outcome for every review finding: `artefacts/2026-12-29-review-learning-loop/stories/rll-s1.md`
- [ ] Report missing outcomes and draw a blind sample of findings: `artefacts/2026-12-29-review-learning-loop/stories/rll-s2.md`

## Human Oversight Level

**Oversight:** Medium
**Rationale:** Changes what the implementer may refuse to fix.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Stable

Architecture guardrails (`.github/architecture-guardrails.md`) were available and checked.
