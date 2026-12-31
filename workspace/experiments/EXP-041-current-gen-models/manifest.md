# EXP-041-current-gen-models

## Experiment metadata

| Field | Value |
|-------|-------|
| experiment_id | EXP-041-current-gen-models |
| experiment_type | model-sweep |
| created | 2026-12-30 |
| operator | Hamish King |
| status | complete |

## Sweep configuration

| Field | Value |
|-------|-------|
| layer | 2 (programmatic, `claude -p` on the Claude subscription) |
| trigger | new-model-release |
| skills_swept | discovery, definition, review, test-plan, definition-of-ready, implementation-plan, definition-of-done |
| models_compared | claude-haiku-5-5, claude-sonnet-5-6, claude-opus-5-6 |
| trials_per_cell | 1 |
| judge_model | claude-opus-5-6 |
| corpus_cases | review T3, discovery T3, definition T3, definition-of-ready T5, test-plan T5, definition-of-done T6, implementation-plan IL-S3 |

## Hypothesis

Current-generation models can be run through the subscription route and scored by the existing rubrics.

## Cost estimate

No API spend. Draws on the Claude Pro usage limit.

## Deviations from template

- Superseded by EXP-041R: one-shot runs scored correct stop-and-ask behaviour as failure. Kept as the audit trail. Results: `pilot-results.md`.
- One trial per cell, not three.
- The judge is also one of the candidates.
- Not comparable with earlier API or Copilot experiments: different route, and the skill is always the system prompt.
