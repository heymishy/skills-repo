# Review Report: Re-run the evaluations with a stand-in model and keep every result: Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8a.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F, G and H (F, G and H: no test file exists yet)
**Reviewer note:** The reviewer is the same AI session that wrote the stories, so this is not an independent review.
**Outcome:** PASS with MEDIUM findings answered in the story

## Progress summary

Run 1: 0 HIGH, 3 MEDIUM, 1 LOW

## HIGH findings

None.

## MEDIUM findings

### 1-M1 [C] A result for a skill is added only "when all runs of its skill are on record", which cannot be met when some of the skill's cases cannot be run

The first draft did not say that runs the runner classes as not runnable do not count, so a skill with one unrunnable case could never get results.

**Resolution:** Reworded to "all the runnable runs of its skill and model".

### 1-M2 [E] The fingerprint code was placed in the engine, but gac-s9a must compute the same fingerprints in the web process, and gac-s8b forbids the web process from requiring the engine

The two stories would have contradicted each other.

**Resolution:** A read-only module `src/enforcement/eval-store.js` now holds parsing, fingerprints and the currency rule; the web may require it, not the engine. gac-s8a, gac-s8b and gac-s9a say so.

### 1-M3 [B] Where results live is not decided anywhere: gac-s4 used a database table, the older gac-s8 said only "the results store"

A command-line refresh writing a production database would need a second credential; the web needs to read the results.

**Resolution:** Chosen: an append-only file in `governance/`, which ships in the image and follows the pattern of the mapping files. Put to the owner as question O2 with a recommendation (the file).

## LOW findings

### 1-L1 [D] The price table is a copy dated 2026-05-12

It may be stale at the first real run.

**Resolution:** gac-s8c checks the prices before approval.

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 5 | PASS |

## Checks made against the repository

The reviewer read `governance/eval-coverage.json`, `src/enforcement/eval-coverage.js`, `scripts/run-model-sweep.js`, `skills/*/EVAL.md` and a corpus case per skill, `src/web-ui/modules/gates-panel.js`, `src/web-ui/routes/gates.js`, `tests/check-gac-s3-gate-panel.js`, the Dockerfile and product constraints 5 and 12, and the closest merged stories (gac-s7, gac-s4, gac-s10c4b), before judging.
