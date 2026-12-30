# Spike Outcome: T3 Code and cross-model adversarial review

**Opened:** 2026-12-30 | **Scope:** standard | **Steps taken:** 4
**Done condition met:** Partially — two papers read in full and six in part; T3 Code not run.
**Artefact path:** `artefacts/2026-12-30-cross-model-adversarial-review-spike/spikes/t3code-adversarial-review-outcome.md`

---

## Outcome: REDESIGN

### What was found

See [the research report](../research/cross-model-adversarial-review-report.md). T3 Code can be scripted but is a fast-moving front end with no named review feature. A second strong model finds partly different defects; evidence that it beats a fresh same-model reviewer is weak, depends on the pairing, and is more suggestive for documents than for code.

### Reasoning

The valuable part is independent review, which does not depend on T3 Code. Building the skills on one tool would tie every fork to it for a benefit that has not yet been measured here.

---

## If REDESIGN

**What needs to change:** replace "use T3 Code in the skills" with "add a tool-neutral independent-review contract, with T3 Code as an optional runner", and test the cross-model claim before mandating it.
**Suggested direction:** the contract, skill table and experiment in the research report.
**Return to:** /discovery.

---

## What remains unknown

Whether a second vendor finds enough extra real defects in this repo's work to pay for itself; which direction of pairing works with current models; whether the documented `t3` commands exist in the stable release; T3 Code's telemetry and security posture; whether provider sessions under T3 Code load repo instructions.

---

## Discovery fields resolved

No parent discovery exists.

**Discovery re-run needed?** Not applicable.

---

## Decision log reference

`artefacts/2026-12-30-cross-model-adversarial-review-spike/decisions.md`
