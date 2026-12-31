# EXP-041R pilot rerun with the one-shot instruction (2026-12-30)

Provider: `claude -p`. Judge: claude-opus-5-6. One trial, one case per skill. Not enough to change model routing.

| Skill (case) | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|---|---|---|---|
| discovery (T3) | 0.91 | 0.95 | 0.96 (marked fail by override) |
| definition (T3) | 0.94 | 0.89 | 0.89 |
| review (T3) | 0.86 | 0.82 | 0.88 |
| test-plan (T5) | 0.94 | 0.94 | 0.94 |
| definition-of-ready (T5) | 0.83 | 0.90 | 0.90 |
| implementation-plan (IL-S3) | 0.85 | 0.91 | 0.96 |
| definition-of-done (T6) | 0.95 | 0.99 | 1.00 |

The Opus discovery fail comes from the sweep's process-violation override, which flags a bold heading before a question even when the output is a finished artefact.
