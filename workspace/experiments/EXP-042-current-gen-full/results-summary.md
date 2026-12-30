# EXP-042 results: current-generation models, full corpus (2026-12-30 to 2026-12-31)

Route: `claude -p` on the Claude subscription. Judge: claude-opus-5-6. One trial per cell. 171 cells. Per-cell rows are in `scorecard.md`.

| Skill (cases) | Haiku 5.5 mean, pass | Sonnet 5.6 mean, pass | Opus 5.6 mean, pass |
|---|---|---|---|
| discovery (13) | 0.89, 13 | 0.91, 13 | 0.93, 13 |
| definition (7) | 0.91, 7 | 0.95, 7 | 0.93, 7 |
| definition-of-ready (6) | 0.83, 5 | 0.84, 6 | 0.87, 6 |
| test-plan (5) | 0.93, n/a | 0.95, n/a | 0.97, n/a |
| implementation-plan (6) | 0.92 (3 scored), 3 | 0.94, 6 | 0.95, 6 |
| review (7) | 0.64, 2 | 0.65, 2 | 0.69, 3 |
| definition-of-done (13) | 0.78, 5 | 0.83, 7 | 0.77, 4 |

## Correction (EXP-043)

Implementation-plan scores are invalid: the judge received a heading instead of the reference DoR (harness fault, since fixed; not rerun). Definition-of-ready, test-plan, review T5 and T6 and several definition-of-done cases also have corpus or rubric faults. See `../EXP-043-corpus-rubric-audit/audit.md` before using any number below.

## Findings

- Haiku 5.5 is close to the other two on discovery, definition, definition-of-ready and test-plan.
- Haiku 5.5 failed the implementation-plan structural gate on 3 of 6 cases (no confirm-GREEN step in every task). It passed one of those cases (IL-S3) in both pilots, so it varies between trials.
- Review: with defect markers removed, all three models still found the planted HIGH defects (D1 1.0, one 0.9). All three also raised HIGH findings on both clean cases (T5, T6). Cause not established: review skill, corpus or rubric.
- Definition-of-done: all three models downgrade criteria that have passing tests, asking for live or browser evidence. Cause not established: skill wording or rubric.

## Limits

One trial per cell. The judge is also a candidate. The test-plan judge returns no pass field. Discovery T2, T4, T5 and two conversation cases were not run. The run stopped twice (background time limit, then the 5-hour usage limit) and was resumed; the missing cells were run afterwards. Email addresses in outputs were redacted, partly after judging.
