# Review Report: Connect the refresh to a real model through a command, tested without any model or key: Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8b.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F, G and H (F, G and H: no test file exists yet)
**Reviewer note:** The reviewer is the same AI session that wrote the stories, so this is not an independent review.
**Outcome:** FAIL until the HIGH finding is fixed (it was fixed in the story before this record was filed; see run 2)

## Progress summary

Run 1: 1 HIGH, 2 MEDIUM, 1 LOW

## HIGH findings

### 1-H1 [A] The older gac-s8 promised a refresh of "mapped checks" on real models, which the existing harness cannot do

`scripts/run-model-sweep.js` runs `main()` when required (nothing can be imported), skips every case without an Operator input section, and fills only three judge placeholders. Of the 34 case files behind the 23 covered rubric checks, only the definition, discovery, implementation plan and definition of done cases have an input section, and several judge prompts need placeholders no code fills (STORY_CONTENT, PLANTED_DEFECT, REVIEW_REPORT, TEST_PLAN_SUMMARY, PR_DESCRIPTION). A story written as "refresh every covered check" would have been unbuildable or silently wrong.

**Resolution:** The runner classifies each case as runnable or not with a reason; the story states what the first real run will and will not cover; widening it is an owner decision (O3). Nothing is counted as failed when it could not run.

## MEDIUM findings

### 1-M1 [C] A test that only checks a setter was assigned would pass a wrong runner (CLAUDE.md D37 rule 4)

The wiring criterion was only "wired".

**Resolution:** AC6 now runs the command's `main()` on a stand-in transport with two differing replies and asserts two different, correct results and figures.

### 1-M2 [C] The mock payload shape for the transport was unspecified

CLAUDE.md requires the mock to match the real response shape.

**Resolution:** The story fixes the shape (`content[].text`, `usage.input_tokens` and `usage.output_tokens`) and adds a source check against the sweep's parser.

## LOW findings

### 1-L1 [D] Prompt helpers are copied, so they can drift

Editing the sweep was rejected as riskier.

**Resolution:** A drift guard test on the three placeholder lines; exporting from the sweep is a possible later clean-up.

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |

## Checks made against the repository

The reviewer read `governance/eval-coverage.json`, `src/enforcement/eval-coverage.js`, `scripts/run-model-sweep.js`, `skills/*/EVAL.md` and a corpus case per skill, `src/web-ui/modules/gates-panel.js`, `src/web-ui/routes/gates.js`, `tests/check-gac-s3-gate-panel.js`, the Dockerfile and product constraints 5 and 12, and the closest merged stories (gac-s7, gac-s4, gac-s10c4b), before judging.
