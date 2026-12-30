# EXP-044-current-gen-corrected

## Experiment metadata

| Field | Value |
|-------|-------|
| experiment_id | EXP-044-current-gen-corrected |
| experiment_type | model-sweep |
| created | 2026-12-31 |
| operator | Hamish King |
| status | in-progress |

## Sweep configuration

| Field | Value |
|-------|-------|
| layer | 2 (programmatic, `claude -p` on the Claude subscription) |
| trigger | new-model-release |
| skills_swept | discovery, definition, review, test-plan, definition-of-ready, implementation-plan, definition-of-done |
| models_compared | claude-haiku-5-5, claude-sonnet-5-6, claude-opus-5-6 |
| trials_per_cell | 1 |
| judge_model | claude-opus-5-6 |
| corpus_cases | all 56 scored cases that can be run in one shot |

## Hypothesis

With judge inputs and cases corrected (cgm-s2), most of the low review and definition-of-done scores in EXP-042 disappear.

## Deviations from template

- One trial first; to be extended to three with `--resume` once remaining case faults are checked.
- Discovery T2, T4, T5, the conversation cases and definition S5 are left out.
- Not comparable with EXP-042: cases and judge prompts changed.
