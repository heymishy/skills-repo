# EXP-042-current-gen-full

## Experiment metadata

| Field | Value |
|-------|-------|
| experiment_id | EXP-042-current-gen-full |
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
| corpus_cases | all 57 cases that can be run in one shot |

## Hypothesis

Haiku 5.5 stays close to Sonnet 5.6 and Opus 5.6 across the full corpus.

## Cost estimate

No API spend. Draws on the Claude Pro usage limit.

## Deviations from template

- Discovery T2, T4 and T5 (expect a question) and the two conversation cases are left out.
- The test-plan judge returns no pass field, so read its scores and not its pass rate.
- One trial per cell, not three.
- The judge is also one of the candidates.
- Not comparable with earlier API or Copilot experiments: different route, and the skill is always the system prompt.
- Results: `results-summary.md`. No routing change made.
- Low review and definition-of-done scores: see `low-score-analysis.md`.
