# EXP-041 pilot: current-generation models (2026-12-30)

Provider: `claude -p` (Claude subscription). Judge: claude-opus-5-6. One trial, one case per skill. Not enough to change model routing.

| Skill (case) | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|---|---|---|---|
| discovery (T3) | 0.17 fail | 0.71 fail | 0.97 pass |
| definition (T3) | 0.91 pass | 0.40 fail | 0.94 pass |
| review (T3) | 0.84 pass | 0.85 pass | 0.88 pass |
| test-plan (T5) | 0.94 | 0.20 non-compliant | 1.00 |
| definition-of-ready (T5) | 0.52 fail | 0.82 pass | 0.82 pass |
| implementation-plan (IL-S3) | 0.78 pass | 0.88 pass | 0.97 pass |
| definition-of-done (T6) | 0.92 pass | 0.99 pass | 1.00 pass |

The test-plan judge returns no pass field.

## Read before using these numbers

- Single-turn runs penalise a model that follows a skill's instruction to stop and ask. Sonnet 5.6 on test-plan (no review report supplied) and definition (slicing strategy), and Haiku 5.5 on discovery (clarifying question), stopped for that reason.
- A clarifying reply to discovery should be scored on the clarification rubric (CL1-CL4), which the sweep does not apply.
- The judge is also one of the candidates (Opus 5.6).
- Review corpus inputs carried "PLANTED DEFECT" markers. This route strips them; earlier review results may be inflated if the markers were pasted to the model.
