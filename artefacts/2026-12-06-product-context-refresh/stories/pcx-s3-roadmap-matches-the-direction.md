# Story pcx-s3: the roadmap describes where the platform is and where it is going

**Track:** Short-track (documentation)
**Complexity:** 3
**Scope stability:** Unstable (needs an audit of what shipped, and decision D4 in `decisions.md`)

As `/benefit-metric`, which checks a feature against the roadmap,
I want the roadmap to reflect current status and direction,
So that alignment checks are not made against 2026-07 and 2026-05 snapshots.

## Problem

The commercialisation track is dated 2026-07-14 and its immediate blockers (`tir-s9`, `bri-s3.3`, unprovisioned staging infrastructure) appear resolved from pipeline state, which shows all 9 team-identity-roles stories and all 17 beta-readiness stories at definition-of-done and staging and production deploys running. Phase 5 is "as of 2026-05-14" with no status for workstreams WS0 to WS7. Missing from the roadmap: the reactive and operational work (five features at definition-of-ready), customer journeys, the products dashboard, playback capture, design-system adoption, the November test and CI hardening, and mock-up generation. Several "flagged for reconsideration" items have moved on (for example three CSRF fixes have shipped since) and the roadmap has not recorded it.

## Acceptance criteria

- **AC1 (Acceptance Criterion 1):** Given the commercialisation track, then each "immediate blocker" is marked resolved with the evidence (feature slug and stage in `pipeline-state.json`), or still open with the reason. A claim that paying customers exist is made only if the operator confirms it.
- **AC2:** Given Phase 5, then each of WS0 to WS7 carries a status backed by pipeline state or the repository, or is marked "not started" or "unknown, not checked".
- **AC3:** Given the missing tracks, then the roadmap names them with their feature slugs and current stage, including `2026-12-06-design-mockup-generation` and the deferred items from its discovery (Figma and image import, multi-screen flows, automatic comparison, drag editing) and the separate story map redesign.
- **AC4:** Given each "flagged for reconsideration" item, then it is marked done, still open, or unchecked, with evidence.
- **AC5:** Given decision D4 (the cross-tenant pipeline-state fix at `review` since 2026-10-29), then the roadmap states what the operator decided.
- **AC6:** Given the file, then it carries a dated "status as of" line per section, so future staleness is visible.

## Out of scope

Changing priorities. Writing new roadmap items beyond recording what exists.

## Benefit linkage

Accuracy of product context that `/benefit-metric` reads for alignment checks.

## Architecture constraints

Documentation only. Every status claim traceable to a file in the repository or an operator statement recorded in `decisions.md`.

## Non-functional requirements

Do not hard-wrap prose. Where something was not checked, say so, do not infer.
