# EXP-044 results (one trial per cell, 168 cells, judge claude-opus-5-6)

Mean weighted score, and cells passed. EXP-042 in brackets; cases and judge prompts changed between the two, so this is not a like-for-like comparison.

| Skill | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|-------|-----------|------------|----------|
| discovery | .88, 13/13 (13) | .90, 13/13 (13) | .93, 13/13 (13) |
| definition | .89, 5/6 | .92, 6/6 | .91, 6/6 |
| review | .72, 4/7 (2) | .71, 3/7 (2) | .80, 4/7 (3) |
| test-plan | .93, 5/5 | .93, 5/5 | .95, 5/5 |
| definition-of-ready | .70, 3/6 (5) | .84, 5/6 (6) | .86, 5/6 (6) |
| implementation-plan | .86, 1/6 (3) | .97, 6/6 (6) | .95, 6/6 (6) |
| definition-of-done | .85, 9/13 (5) | .90, 10/13 (7) | .78, 6/13 (4) |

## Likely case faults still present (from reading a sample of failed outputs; not yet fixed)

- review T5 and T6 are still not clean: a filter in scope has no acceptance criterion (T5), and no criterion covers delivery to the network drive or a missing file with a zero exit code (T6). The "phantom HIGH" failures include fair findings.
- definition-of-done S5: the live verification text added by cgm-s2 does not cover closing the call (AC4) or that transcription is off (AC5).
- definition-of-done IL-T1: the test summary never shows `retryCount` or queue state. IL-S5 and IL-S13 have similar partial-evidence objections.
- definition-of-done T2: the added upload control arguably breaks the read-only criterion, so INCOMPLETE is defensible.
- definition-of-ready T4 and T6: the key expects warnings W1 and W3 that the skill's wording does not raise (NFRs are populated; the MEDIUM finding is already acknowledged).

The earlier audit (EXP-043) listed several of these cases as holding. It was wrong.

## Appears to be a real model difference

Haiku 5.5 failed the implementation-plan structural gate on 5 of 6 cases, each time splitting the failing test and the passing run into different tasks. Sonnet and Opus passed all 6. This rests on one trial.

## Do not use yet

Review and definition-of-done scores for model routing.
