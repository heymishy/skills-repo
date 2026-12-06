# Review Report: Record depth, time, change rounds and cost with every approval — Run 1

**Story reference:** `artefacts/2026-12-06-design-mockup-generation/stories/dmg-s8-record-depth-time-rounds-cost.md`
**Date:** 2026-12-07
**Categories run:** A (Traceability), B (Scope discipline), C (AC quality), D (Completeness), E (Architecture compliance), F, G and H (N/A, no journey, skills or journeys route test file in scope)
**Outcome:** PASS

---

## HIGH findings — must resolve before /test-plan

None.

---

## MEDIUM findings — resolve or acknowledge in /decisions

- **[1-M1]** C (AC quality) — AC2: "the record contains the model tokens and credits used by the first pass and, separately, by each revision round". The story does not say where a skill session gets its own token or credit figures on each route. The web UI has a credits record; an agent reading the skill, or the command-line route, may have no figure it can read. If none is available, AC5 turns every cost figure into "not measured", and Meta Metric 2 (cost of a full first pass) can then never be set, which is the reason the story exists.
  Risk if proceeding: the story is delivered, passes its tests, and records nothing useful for cost.
  Fix: name the source for each route (web UI: the credits record; skill route: the session usage figure if the harness provides one, otherwise the operator enters it at approval), and add an AC that the record says which source each figure came from.
  To acknowledge: run /decisions, category RISK-ACCEPT.

- **[1-M2]** C (AC quality) — AC4: the summary reads "from the records without a person re-adding them". That needs a machine-readable record and a script, but the story leaves the record's location and format undecided (the Architecture Constraints say it records in the feature's artefacts and reuses `.github/pipeline-timings.jsonl` "where they fit"; `decisions.md` of 2026-12-07 leaves the pipeline-state field open). The test plan cannot write the fixture for AC4 without a format.
  Risk if proceeding: the record is written in prose and the summary is hand-counted.
  Fix: decide the format before /test-plan (a small JSON file per approval is enough), say whether `pipeline-timings.jsonl` is used or not and why, and name the summary script's path.

---

## LOW findings — note for retrospective

- **[1-L1]** A (Traceability) — The Discovery reference reads "(item 9, and the success indicators)". Scope item 20 was added on 2026-12-07 for exactly this story. Change the reference to item 20.
- **[1-L2]** D (Completeness) — Rated complexity 1. With the measurement source still open (1-M1), 2 is the honest rating until that is settled.

---

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture compliance (E) | 4 | PASS |
| F, G, H fixture hygiene | 5 | N/A |

## Summary

0 HIGH, 2 MEDIUM, 2 LOW across 1 story.
**Outcome:** PASS — no HIGH finding. 1-M1 is the one that matters: without a cost source on at least the web UI route, the cost metric cannot be set.
