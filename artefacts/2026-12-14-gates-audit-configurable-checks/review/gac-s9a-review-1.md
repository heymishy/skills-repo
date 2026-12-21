# Review Report: Show each AI check's reliability on the gate panel, and whether people have checked the judge: Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s9a.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F, G and H (F, G and H: no test file exists yet)
**Reviewer note:** The reviewer is the same AI session that wrote the stories, so this is not an independent review.
**Outcome:** PASS with MEDIUM findings answered in the story

## Progress summary

Run 1: 0 HIGH, 3 MEDIUM, 1 LOW

## HIGH findings

None.

## MEDIUM findings

### 1-M1 [C] The older criterion said an old result makes "the gate read uncovered", but the gac-s3 tests require `Not measured` for a gate with no evaluation

Without a rule for which word shows when, the story would break the existing tests or leave the word undefined.

**Resolution:** Headline rule written: Measured, Uncovered (results exist, none current), Not measured (unchanged, no results). AC3, AC4.

### 1-M2 [E] Layout-dependent criteria were not classified (CLAUDE.md B2)

The older story had no layout criteria at all.

**Resolution:** AC7 and AC8 are classified as an automated visual regression test, spec named; RISK-ACCEPT not chosen.

### 1-M3 [E] Tenant and platform text on the page is untrusted

Stored model names, labeller names and reasons come from files.

**Resolution:** AC5: escaping, length bounds, skipped bad lines, missing store handled.

## LOW findings

### 1-L1 [D] Agreement belongs to a refresh, not a check

A per-check agreement would be false precision.

**Resolution:** The row text says so.

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |

## Checks made against the repository

The reviewer read `governance/eval-coverage.json`, `src/enforcement/eval-coverage.js`, `scripts/run-model-sweep.js`, `skills/*/EVAL.md` and a corpus case per skill, `src/web-ui/modules/gates-panel.js`, `src/web-ui/routes/gates.js`, `tests/check-gac-s3-gate-panel.js`, the Dockerfile and product constraints 5 and 12, and the closest merged stories (gac-s7, gac-s4, gac-s10c4b), before judging.
