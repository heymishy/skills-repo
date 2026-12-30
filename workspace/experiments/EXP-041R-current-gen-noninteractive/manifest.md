# EXP-041R-current-gen-noninteractive

## Experiment metadata

| Field | Value |
|-------|-------|
| experiment_id | EXP-041R-current-gen-noninteractive |
| experiment_type | model-sweep |
| created | 2026-12-30 |
| operator | Hamish King |
| status | complete |

## Sweep configuration

| Field | Value |
|-------|-------|
| layer | 2 (programmatic, `claude -p` on the Claude subscription) |
| trigger | fix-validation of EXP-041 |
| skills_swept | discovery, definition, review, test-plan, definition-of-ready, implementation-plan, definition-of-done |
| models_compared | claude-haiku-5-5, claude-sonnet-5-6, claude-opus-5-6 |
| trials_per_cell | 1 |
| judge_model | claude-opus-5-6 |
| corpus_cases | review T3, discovery T3, definition T3, definition-of-ready T5, test-plan T5, definition-of-done T6, implementation-plan IL-S3 |

## Hypothesis

A one-shot instruction removes the stop-and-ask failures without weakening any gate.

## Cost estimate

No API spend. Draws on the Claude Pro usage limit.

## Deviations from template

- Adds the non-interactive instruction. All three models still blocked the definition-of-ready case. The Opus 5.6 discovery fail is a heading-check false positive, fixed before EXP-042. Results: `pilot-results.md`.
- One trial per cell, not three.
- The judge is also one of the candidates.
- Not comparable with earlier API or Copilot experiments: different route, and the skill is always the system prompt.
