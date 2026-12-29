## Epic: Every review finding ends with a recorded outcome

**Discovery reference:** `artefacts/2026-12-29-review-learning-loop/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-29-review-learning-loop/benefit-metric.md`
**Slicing strategy:** Vertical slice

## Goal

Every finding from the story review and the inner-loop reviews ends as fixed, declined or deferred, the original text is kept, and one command shows what is missing.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    REVIEW[skills/review] --> OUT[review artefact: finding outcomes]\n    INNER[skills/subagent-execution] --> RO[scripts/lib/review-outcome.js] --> OUT\n    OUT --> CHECK[outcome coverage command]\n    OUT --> SAMPLE[blind sample and judge] --> CMP[old vs new skill comparison]\n    SAMPLE --> IA[skills/improvement-agent] --> CMP\n    PLANT[planted findings] --> INNER"}}---

## Out of Scope

- Outcomes for reviews written before this epic.
- Any change to which findings block a gate.

## Benefit Metrics Addressed

| Metric | Current baseline | Target | How this epic moves it |
|--------|-----------------|--------|----------------------|
| Findings with a recorded outcome | No outcome field; some trace for 43% of findings | 100% | It gives every `/review` finding a place where its outcome is written, which does not exist today. It records outcomes for the second source of findings and keeps the findings that a fix currently removes from the structured record. It measures the share of findings with an outcome and shows which are missing. |

## Stories in This Epic

- [ ] Record an outcome for every /review finding — `artefacts/2026-12-29-review-learning-loop/stories/rll-s1.md`
- [ ] Let the implementer decline an inner-loop finding and keep the original findings — `artefacts/2026-12-29-review-learning-loop/stories/rll-s2.md`
- [ ] Report review findings that have no recorded outcome — `artefacts/2026-12-29-review-learning-loop/stories/rll-s3.md`

## Human Oversight Level

**Oversight:** Medium
**Rationale:** Changes what the implementer may refuse to fix.

## Complexity Rating

**Rating:** 2

## Scope Stability

**Stability:** Stable

Architecture guardrails (`.github/architecture-guardrails.md`) were available and checked.
