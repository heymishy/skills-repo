# Story cgm-s5: hand-label sweep outputs

**Track:** short-track
**Parent feature:** 2026-12-30-current-gen-model-eval
**Complexity:** 2
**Scope stability:** Stable

As the platform operator,
I want to mark sweep outputs pass or fail without seeing the judge's verdict,
So that I know how far the judge can be trusted.

**Benefit linkage:** Meta Metric 1 of gac-s9b (judge scores can be cited once compared with people).

## Acceptance criteria

- AC1 (Acceptance Criterion 1): `sample --experiment <id> --seed <n>` draws 30 judged outputs of a sweep over at least 5 skills, mixing judge passes and fails, the same for the same seed.
- AC2: `export --sample <id>` writes one file per item with the case input, expected answer and output, and a sheet for labels; none holds a verdict or score.
- AC3: `import --sample <id> --labeller <name>` records each filled row with its note, ignores blank rows, never changes an existing label, and records nothing if any row is invalid.
- AC4: an output that changed after sampling is refused.
- AC5: `agreement` also reports how many of the labeller's fails the judge failed and how many of their passes it passed.
- AC6: the existing `eval-refresh` behaviour is unchanged.

## Out of scope

A web screen; changing judge prompts in response to results; labelling for you.

## NFRs

No network or key. Sample and label text is stripped of control characters, and paths stay inside the repository.
